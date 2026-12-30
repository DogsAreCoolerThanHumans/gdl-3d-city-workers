#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Generator — B7790
 * Bloque Real Vallarta Calle Sebastian Bach #1290 | License: MIT | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B7790","wave":26,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1290","lat":20.674159,"lon":-103.424148,"catedralOffsetM":[-7968.7,0,283.5],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"dimensionsM":{"widthX":11.3,"heightY":20.4,"depthZ":12.6},"uiAccentHex":"#2D6A4F","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 6-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 138.8m from spawn). Footprint 11.3x12.6m, height 20.4m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"glbFile":"B7790_real_vallarta_calle_sebastian_bach_1290.glb"};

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
function warmHex(h, fb = "#C88A5A") {
  const c = String(h || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) ? fb : "#" + c.toUpperCase();
}
function mixLin(a, b, t) {
  const k = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 1];
}
function mapPt(face, baseD, u, v, w) {
  if (face === "+Z") return [u, v, baseD + w];
  if (face === "-Z") return [-u, v, -baseD - w];
  if (face === "+X") return [baseD + w, v, -u];
  return [-baseD - w, v, u];
}
function fBox(mb, face, baseD, uc, vc, wc, su, sv, sw, rgba, back = false, opts = {}) {
  if (su < 0.008 || sv < 0.008 || sw < 0.008) return;
  const u0 = uc - su * 0.5, u1 = uc + su * 0.5;
  const v0 = vc - sv * 0.5, v1 = vc + sv * 0.5;
  const w0 = wc - sw * 0.5, w1 = wc + sw * 0.5;
  const p = (u, v, w) => mapPt(face, baseD, u, v, w);
  mb.addFlatQuad(p(u0, v0, w1), p(u1, v0, w1), p(u1, v1, w1), p(u0, v1, w1), rgba, opts);
  mb.addFlatQuad(p(u1, v0, w1), p(u1, v0, w0), p(u1, v1, w0), p(u1, v1, w1), rgba, opts);
  mb.addFlatQuad(p(u0, v0, w0), p(u0, v0, w1), p(u0, v1, w1), p(u0, v1, w0), rgba, opts);
  mb.addFlatQuad(p(u0, v1, w1), p(u1, v1, w1), p(u1, v1, w0), p(u0, v1, w0), rgba, opts);
  if (!opts.skipBot) mb.addFlatQuad(p(u0, v0, w0), p(u1, v0, w0), p(u1, v0, w1), p(u0, v0, w1), rgba, opts);
  if (back) mb.addFlatQuad(p(u1, v0, w0), p(u0, v0, w0), p(u0, v1, w0), p(u1, v1, w0), rgba, opts);
}
function addOrientedCyl(mb, p0, p1, r0, r1, segs, rgba, groundY = 0) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(len) || len < 0.008) return;
  const n = Math.max(4, Math.round(segs)), rad0 = Math.max(0.005, r0), rad1 = Math.max(0.005, r1);
  const tx = dx / len, ty = dy / len, tz = dz / len;
  const rx = Math.abs(ty) > 0.92 ? 1 : 0, ry = Math.abs(ty) > 0.92 ? 0 : 1;
  let ux = -tz * ry, uy = tz * rx, uz = tx * ry - ty * rx;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
  const ao = (y, ny) => clamp((0.68 + 0.32 * (1 - Math.exp(-Math.max(0, y - groundY) / 3.4))) * (ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95), 0.28, 1.06);
  const s0 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    const nx = ux * ca + vx * sa, ny = uy * ca + vy * sa, nz = uz * ca + vz * sa;
    mb.addVertex(p0[0] + nx * rad0, p0[1] + ny * rad0, p0[2] + nz * rad0, nx, ny, nz, i / n, 0, shadeColor(rgba, ao(p0[1] + ny * rad0, ny)));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    const nx = ux * ca + vx * sa, ny = uy * ca + vy * sa, nz = uz * ca + vz * sa;
    mb.addVertex(p1[0] + nx * rad1, p1[1] + ny * rad1, p1[2] + nz * rad1, nx, ny, nz, i / n, len * 0.5, shadeColor(rgba, ao(p1[1] + ny * rad1, ny)));
  }
  for (let i = 0; i < n; i++) mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
  const f0 = ao(p0[1], -ty), c0 = mb.addVertex(p0[0], p0[1], p0[2], -tx, -ty, -tz, 0.5, 0.5, shadeColor(rgba, f0)), r0s = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    mb.addVertex(p0[0] + (ux * ca + vx * sa) * rad0, p0[1] + (uy * ca + vy * sa) * rad0, p0[2] + (uz * ca + vz * sa) * rad0, -tx, -ty, -tz, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, f0));
  }
  for (let i = 0; i < n; i++) mb.addTriangle(c0, r0s + i + 1, r0s + i);
  const f1 = ao(p1[1], ty), c1 = mb.addVertex(p1[0], p1[1], p1[2], tx, ty, tz, 0.5, 0.5, shadeColor(rgba, f1)), r1s = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    mb.addVertex(p1[0] + (ux * ca + vx * sa) * rad1, p1[1] + (uy * ca + vy * sa) * rad1, p1[2] + (uz * ca + vz * sa) * rad1, tx, ty, tz, 0.5 + 0.5 * ca, 0.5 + 0.5 * sa, shadeColor(rgba, f1));
  }
  for (let i = 0; i < n; i++) mb.addTriangle(c1, r1s + i, r1s + i + 1);
}
function sceneTris(sc) {
  let t = 0;
  for (const g of sc.meshGroups) for (const m of g.primitives) t += m.triangleCount;
  return t;
}

export function build() {
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const halfW = W * 0.5, halfD = D * 0.5;
  const fm = String(SHARD.architecturalBrief || "").match(/(\d+)-story/);
  const floors = fm ? clamp(parseInt(fm[1], 10), 2, 6) : clamp(Math.round((H - 0.9) / 3.2), 2, 6);
  const briefLow = String(SHARD.architecturalBrief || "").toLowerCase();
  const style = briefLow.includes("comercial vallarta") ? "vallarta"
    : briefLow.includes("lazaro cardenas") ? "lazaro"
    : briefLow.includes("arbolada zapopan") ? "patria"
    : briefLow.includes("tapatia modernista") ? "tapatia" : "galerias";

  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const variant = seed % 4, balStyle = seed % 3;
  const hasComm = style === "vallarta" || style === "lazaro" || (variant === 1 && W >= 11.0);
  const hasAwning = hasComm || (seed % 3) !== 0;

  const pal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const p0 = warmHex(pal[0], "#EDE4D7"), p1 = warmHex(pal[1], "#C98548"), p2 = warmHex(pal[2], "#524940");
  const p3 = warmHex(pal[3], "#B46B3C"), p4 = warmHex(pal[4], "#F4ECE0"), uiHex = warmHex(SHARD.uiAccentHex, "#D8914E");

  const cStucco = mixLin(hexToLinear(p0), hexToLinear(p4), 0.15 + rng() * 0.35);
  const cStuccoAlt = mixLin(hexToLinear(p1), hexToLinear(p0), 0.25 + rng() * 0.25);
  const cAccent = hexToLinear(p3), cCantera = mixLin(hexToLinear(p4), hexToLinear("#D8C9B4"), 0.35);
  const cPlinth = mixLin(hexToLinear("#685D52"), hexToLinear(p2), 0.38);
  const cIron = mixLin(hexToLinear(p2), hexToLinear("#2A2521"), 0.55);
  const cConc = hexToLinear("#9D9488"), cCurb = hexToLinear("#8B8276"), cWarn = hexToLinear("#C7893A");
  const cWood = mixLin(hexToLinear("#6F4A2E"), hexToLinear(p3), 0.28);
  const cGlass = hexToLinear("#382F27"), cLit = hexToLinear("#B67B3E"), cGlow = hexToLinear("#E09B4B");
  const cRoof = mixLin(hexToLinear("#9B472B"), hexToLinear(p3), 0.35);
  const cTinaco = hexToLinear((seed % 2) === 0 ? "#C7B59B" : "#2B2825");
  const cSteel = hexToLinear("#B6AB9C"), cTube = hexToLinear("#2E2924"), cCopper = hexToLinear("#B77335");
  const cFol = hexToLinear("#2D6A4F"), cFolAlt = hexToLinear("#4D6336"), cPot = hexToLinear("#A85432");
  const cSoil = hexToLinear("#3F3126"), cTrim = hexToLinear(uiHex);

  const sc = new GltfSceneBuilder(SHARD.id + "_Block");
  const mStuc = sc.addMaterial("Stucco_Wall", { roughnessFactor: 0.90 });
  const mCant = sc.addMaterial("Cantera_Stone", { roughnessFactor: 0.84 });
  const mConc = sc.addMaterial("Banqueta_Concrete", { metallicFactor: 0.02, roughnessFactor: 0.92 });
  const mIron = sc.addMaterial("Herreria_Iron", { metallicFactor: 0.65, roughnessFactor: 0.42 });
  const mWood = sc.addMaterial("Timber_Warm", { metallicFactor: 0.02, roughnessFactor: 0.72 });
  const mGlass = sc.addMaterial("Glass_Bronze", { metallicFactor: 0.58, roughnessFactor: 0.16 });
  const mEmis = sc.addMaterial("Amber_Glow", { roughnessFactor: 0.35, emissiveFactor: [0.36, 0.21, 0.07] });
  const mRoof = sc.addMaterial("Azotea_Seal", { metallicFactor: 0.02, roughnessFactor: 0.88 });
  const mMet = sc.addMaterial("Roof_Metal", { metallicFactor: 0.78, roughnessFactor: 0.30 });
  const mFol = sc.addMaterial("Flora_Canopy", { roughnessFactor: 0.86 });

  const curbH = 0.18, parH = H <= 8.5 ? 0.68 : 0.82, azY = H - parH, usableH = azY - curbH;
  const gH = floors === 2 ? Math.max(3.58, usableH * 0.56) : clamp(usableH / floors + 0.55, 3.65, 4.15);
  const uH = (usableH - gH) / Math.max(1, floors - 1), gTop = curbH + gH;
  const fTops = [gTop];
  for (let f = 1; f < floors; f++) fTops.push(gTop + uH * f);

  const doorW = clamp(Math.min(W * 0.30, 3.40), 2.52, 3.40), doorHalfW = doorW * 0.5;
  const doorH = clamp(Math.min(gH - 0.30, 3.55), 3.24, 3.55), doorTop = curbH + doorH;
  const wallT = 0.36, alcD = clamp(D * 0.27, 2.9, 4.5), alcHW = Math.min(halfW - wallT - 0.35, doorHalfW + 0.75);
  const alcH = gH - 0.16, frontZ = halfD;
  const swD = clamp(D * 0.155, 1.50, 2.15), sidePad = clamp(W * 0.038, 0.24, 0.42), backPad = 0.18;
  const swMinX = -halfW - sidePad, swMaxX = halfW + sidePad, swMinZ = -halfD - backPad, swMaxZ = halfD + swD;
  const swW = swMaxX - swMinX, swSpanD = swMaxZ - swMinZ, maxEqY = H + Math.min(1.85, H * 0.19);

  // 1. banqueta_018m_curb
  const gBanq = sc.createMeshGroup("banqueta_018m_curb");
  const bConc = gBanq.addPrimitive(mConc, "b_conc"), bCant = gBanq.addPrimitive(mCant, "b_cant");
  const bIron = gBanq.addPrimitive(mIron, "b_iron"), bFol = gBanq.addPrimitive(mFol, "b_fol"), bGlow = gBanq.addPrimitive(mEmis, "b_glow");

  bConc.addBox(0, 0.0725, (swMinZ + swMaxZ) * 0.5, swW - 0.04, 0.145, swSpanD - 0.04, shadeColor(cConc, 0.90), { aoStrength: 0.25 });
  const nxP = clamp(Math.round(swW / 2.2), 4, 8), pW = swW / nxP, pD = swD * 0.5;
  for (let ix = 0; ix < nxP; ix++) {
    for (let iz = 0; iz < 2; iz++) {
      bConc.addBox(swMinX + (ix + 0.5) * pW, 0.1625, frontZ + (iz + 0.5) * pD, pW - 0.025, 0.035, pD - 0.025, shadeColor(cConc, 0.94 + ((ix * 7 + iz * 13 + seed) % 5) * 0.025), { skipBottom: true });
    }
  }
  const sRun = frontZ - swMinZ;
  bConc.addBox(-halfW - sidePad * 0.5, 0.1625, swMinZ + sRun * 0.5, sidePad - 0.015, 0.035, sRun, shadeColor(cConc, 0.93), { skipBottom: true });
  bConc.addBox(halfW + sidePad * 0.5, 0.1625, swMinZ + sRun * 0.5, sidePad - 0.015, 0.035, sRun, shadeColor(cConc, 0.93), { skipBottom: true });
  bConc.addBox(0, 0.1625, -halfD - backPad * 0.5, W, 0.035, backPad - 0.015, shadeColor(cConc, 0.88), { skipBottom: true });

  const nCurb = clamp(Math.round(swW / 1.25), 6, 15), cSeg = swW / nCurb;
  for (let i = 0; i < nCurb; i++) {
    const cx = swMinX + (i + 0.5) * cSeg, col = Math.abs(cx) > swW * 0.34 ? shadeColor(cWarn, 0.94) : shadeColor(cCurb, 0.92 + (i % 2) * 0.06);
    const x0 = cx - (cSeg - 0.014) * 0.5, x1 = cx + (cSeg - 0.014) * 0.5, zOut = swMaxZ, zIn = swMaxZ - 0.16;
    bConc.addBox(cx, 0.065, swMaxZ - 0.08, cSeg - 0.014, 0.13, 0.16, col, { aoStrength: 0.30 });
    bConc.addFlatQuad([x0, 0.13, zOut], [x1, 0.13, zOut], [x1, 0.18, zOut - 0.045], [x0, 0.18, zOut - 0.045], shadeColor(col, 1.06));
    bConc.addFlatQuad([x0, 0.18, zOut - 0.045], [x1, 0.18, zOut - 0.045], [x1, 0.18, zIn], [x0, 0.18, zIn], shadeColor(col, 1.02));
  }
  const tCols = clamp(Math.floor(doorW / 0.48), 5, 7);
  for (let i = 0; i < tCols; i++) {
    const tx = -doorHalfW + ((i + 0.5) * doorW) / tCols;
    bCant.addBox(tx, 0.188, swMaxZ - 0.40, 0.30, 0.016, 0.28, shadeColor(cWarn, 0.98), { skipBottom: true });
    bCant.addBox(tx, 0.199, swMaxZ - 0.40, 0.09, 0.012, 0.09, shadeColor(cWarn, 1.06), { skipBottom: true });
  }
  const grX = clamp(halfW - 1.5, doorHalfW + 1.15, swMaxX - 1.1);
  if (grX > doorHalfW + 0.85) {
    bIron.addBox(grX, 0.184, swMaxZ - 0.58, 0.72, 0.014, 0.40, cIron, { skipBottom: true });
    for (let s = -2; s <= 2; s++) bIron.addBox(grX + s * 0.12, 0.193, swMaxZ - 0.58, 0.032, 0.012, 0.34, shadeColor(cIron, 1.18), { skipBottom: true });
  }
  const bolOff = Math.min(halfW - 0.45, doorHalfW + 0.95);
  const bolXs = W >= 14.5 ? [-bolOff, bolOff, -halfW + 0.65, halfW - 0.65] : [-bolOff, bolOff];
  for (const bx of bolXs) {
    if (Math.abs(bx) < doorHalfW + 0.55) continue;
    bIron.addLathe(bx, 0.18, swMaxZ - 0.36, [[0.09, 0], [0.09, 0.06], [0.07, 0.68], [0.075, 0.73], [0.015, 0.79]], 8, cIron, { groundY: 0.18 });
    bGlow.addCylinder(bx, 0.60, swMaxZ - 0.36, 0.072, 0.072, 0.045, 8, cGlow, { capTop: false, capBottom: false });
  }
  const plOff = Math.min(halfW - 0.85, Math.max(doorHalfW + 1.55, W * 0.36));
  if (plOff > doorHalfW + 1.15 && swMaxZ - frontZ >= 1.48) {
    const pZ = frontZ + clamp(swD * 0.56, 0.80, 1.16);
    for (const s of [-1, 1]) {
      const px = s * plOff;
      if (style === "patria" || style === "tapatia") {
        bCant.addBox(px, 0.34, pZ, 1.0, 0.32, 0.70, cCantera, { skipBottom: true });
        bCant.addBox(px, 0.51, pZ, 1.06, 0.05, 0.76, shadeColor(cCantera, 1.08), { skipBottom: true });
        bFol.addBox(px, 0.48, pZ, 0.84, 0.06, 0.54, cSoil, { skipBottom: true });
        bFol.addCylinder(px, 0.50, pZ, 0.05, 0.036, 0.62, 6, cWood, { groundY: 0.5 });
        bFol.addSphere(px, 1.12, pZ, 0.34, 0.28, 0.28, 5, 7, cFol, { groundY: 0.5 });
        bFol.addSphere(px + s * 0.20, 0.94, pZ + 0.05, 0.22, 0.20, 0.20, 4, 6, cFolAlt, { groundY: 0.5 });
      } else {
        bCant.addLathe(px, 0.18, pZ, [[0.18, 0], [0.23, 0.10], [0.30, 0.36], [0.32, 0.52], [0.24, 0.58]], 8, cPot, { groundY: 0.18 });
        bFol.addCylinder(px, 0.70, pZ, 0.22, 0.22, 0.05, 8, cSoil, { capBottom: false });
        bFol.addSphere(px, 1.00, pZ, 0.29, 0.27, 0.29, 5, 7, cFol, { groundY: 0.18 });
      }
    }
  }

  // 2. primary_building_mass
  const gMass = sc.createMeshGroup("primary_building_mass");
  const pStuc = gMass.addPrimitive(mStuc, "m_stuc"), pCant = gMass.addPrimitive(mCant, "m_cant");
  const pWood = gMass.addPrimitive(mWood, "m_wood"), pIron = gMass.addPrimitive(mIron, "m_iron");
  const plinthTop = curbH + 0.88, leftSeg = halfW - doorHalfW, fwcZ = halfD - wallT * 0.5;

  pStuc.addBox(0, gTop * 0.5, -halfD + wallT * 0.5, W, gTop, wallT, cStucco);
  pStuc.addBox(-halfW + wallT * 0.5, gTop * 0.5, 0, wallT, gTop, D - wallT * 2, shadeColor(cStucco, 0.96));
  pStuc.addBox(halfW - wallT * 0.5, gTop * 0.5, 0, wallT, gTop, D - wallT * 2, shadeColor(cStucco, 0.96));
  pCant.addBox(0, curbH * 0.5, 0, W - wallT * 1.9, curbH, D - wallT * 1.9, shadeColor(cConc, 0.94));
  // Split front wall around entrance_main (open walkable void!)
  pStuc.addBox(-doorHalfW - leftSeg * 0.5, (gTop + plinthTop) * 0.5, fwcZ, leftSeg, gTop - plinthTop, wallT, cStucco);
  pCant.addBox(-doorHalfW - leftSeg * 0.5, plinthTop * 0.5, fwcZ, leftSeg, plinthTop, wallT + 0.04, cPlinth);
  pStuc.addBox(doorHalfW + leftSeg * 0.5, (gTop + plinthTop) * 0.5, fwcZ, leftSeg, gTop - plinthTop, wallT, cStucco);
  pCant.addBox(doorHalfW + leftSeg * 0.5, plinthTop * 0.5, fwcZ, leftSeg, plinthTop, wallT + 0.04, cPlinth);
  if (gTop - doorTop > 0.04) pStuc.addBox(0, doorTop + (gTop - doorTop) * 0.5, fwcZ, doorW + 0.04, gTop - doorTop, wallT, cStucco);
  fBox(pCant, "-Z", halfD, 0, plinthTop * 0.5, 0.025, W + 0.06, plinthTop, 0.05, cPlinth);
  fBox(pCant, "-X", halfW, 0, plinthTop * 0.5, 0.025, D + 0.04, plinthTop, 0.05, cPlinth);
  fBox(pCant, "+X", halfW, 0, plinthTop * 0.5, 0.025, D + 0.04, plinthTop, 0.05, cPlinth);
  fBox(pCant, "+Z", halfD, -doorHalfW - leftSeg * 0.5, plinthTop + 0.04, 0.04, leftSeg + 0.06, 0.08, 0.09, cCantera);
  fBox(pCant, "+Z", halfD, doorHalfW + leftSeg * 0.5, plinthTop + 0.04, 0.04, leftSeg + 0.06, 0.08, 0.09, cCantera);
  fBox(pCant, "-Z", halfD, 0, plinthTop + 0.04, 0.04, W + 0.08, 0.08, 0.09, cCantera);

  for (let f = 1; f < floors; f++) {
    const y0 = fTops[f - 1], fh = fTops[f] - y0;
    const isAlt = (variant === 0 && f === floors - 1) || (variant === 2 && f % 2 === 1) || (style === "tapatia" && f === 1);
    pStuc.addBox(0, y0 + fh * 0.5, 0, W, fh, D, isAlt ? cStuccoAlt : shadeColor(cStucco, 0.96 + (f % 2) * 0.04));
    if (variant === 3 && f === floors - 1 && W >= 11.0) fBox(pStuc, "+Z", halfD, W * 0.14, y0 + fh * 0.5, 0.14, W * 0.54, fh - 0.12, 0.28, cStuccoAlt);
    pCant.addBox(0, y0 + 0.05, 0, W + 0.16, 0.12, D + 0.16, cCantera);
  }

  if (hasAwning) {
    const awnY = Math.max(doorTop + 0.18, gTop - 0.28), awnP = clamp(swD * 0.42, 0.60, 0.92), awnW = W - 0.24;
    pIron.addBox(0, awnY, halfD + awnP * 0.5, awnW, 0.09, awnP, cIron);
    pWood.addBox(0, awnY - 0.05, halfD + awnP * 0.48, awnW - 0.14, 0.03, awnP - 0.10, cWood);
    const nSl = clamp(Math.round(awnW / 1.35), 6, 14);
    for (let i = 0; i < nSl; i++) pWood.addBox(-awnW * 0.45 + (i * awnW * 0.90) / Math.max(1, nSl - 1), awnY - 0.08, halfD + awnP * 0.48, 0.06, 0.04, awnP - 0.16, shadeColor(cWood, 0.88));
    for (const rx of [-awnW * 0.42, awnW * 0.42]) {
      addOrientedCyl(pIron, [rx, awnY + 0.04, halfD + awnP - 0.10], [rx, Math.min(gTop + 0.24, awnY + 0.52), halfD + 0.03], 0.022, 0.022, 6, cIron);
    }
  }

  const pilW = clamp(W * 0.042, 0.34, 0.54);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    pCant.addBox(sx * (halfW - pilW * 0.28), azY * 0.5, sz * (halfD - pilW * 0.28), pilW * 0.84, azY, pilW * 0.84, shadeColor(cCantera, 0.96));
  }
  const fBays = clamp(Math.round((W - 1.2) / 3.2), 2, 5);
  for (let b = 1; b < fBays; b++) {
    const bx = -halfW + (b * W) / fBays;
    if (Math.abs(bx) < doorHalfW + 0.35) fBox(pCant, "+Z", halfD, bx, (gTop + azY) * 0.5, 0.055, 0.26, azY - gTop, 0.11, shadeColor(cCantera, 0.98));
    else fBox(pCant, "+Z", halfD, bx, azY * 0.5, 0.055, 0.26, azY, 0.11, shadeColor(cCantera, 0.98));
  }
  pCant.addCorniceProfile(0, azY - 0.34, 0, W, 0.26, null, shadeColor(cCantera, 1.04), { height: 0.36, wrapRect: [W, D] });

  for (const sx of [-1, 1]) {
    const dx = sx * (halfW - 0.26);
    pIron.addCylinder(dx, curbH, -halfD - 0.085, 0.055, 0.055, azY - curbH - 0.05, 6, cIron, { groundY: curbH });
    for (let k = 1; k <= Math.max(2, floors); k++) fBox(pIron, "-Z", halfD, -dx, curbH + (k * (azY - curbH - 0.4)) / (floors + 1), 0.05, 0.14, 0.05, 0.09, shadeColor(cIron, 1.15));
  }
  fBox(pIron, "-Z", halfD, halfW - 1.15, curbH + 1.35, 0.065, 0.72, 0.95, 0.13, shadeColor(cIron, 1.12));
  if (style === "galerias" || style === "vallarta") {
    const fs = (seed % 2 === 0) ? -1 : 1, fx0 = fs * (halfW - 0.95);
    if (Math.abs(fx0) > doorHalfW + 0.65) {
      const nF = clamp(Math.floor((W * 0.22) / 0.52), 3, 5);
      for (let i = 0; i < nF; i++) {
        const fx = fx0 - fs * (i * 0.36);
        if (Math.abs(fx) < doorHalfW + 0.55) break;
        fBox(pWood, "+Z", halfD, fx, (gTop + azY) * 0.5, 0.12, 0.09, azY - gTop - 0.24, 0.22, shadeColor(cAccent, 0.92 + (i % 2) * 0.08));
      }
    }
  }

  // 3. street_facade_windows (crisp recessed frames using minimal visible quads)
  const gWin = sc.createMeshGroup("street_facade_windows");
  const wCant = gWin.addPrimitive(mCant, "w_cant"), wIron = gWin.addPrimitive(mIron, "w_iron");
  const wGlass = gWin.addPrimitive(mGlass, "w_glass"), wGlow = gWin.addPrimitive(mEmis, "w_glow"), wWood = gWin.addPrimitive(mWood, "w_wood");

  const upperFloors = Math.max(1, floors - 1);
  const sBays = clamp(Math.round((D - 1.8) / 3.8), 2, 4);
  const rBays = clamp(Math.round((W - 1.8) / 4.2), 2, 4);
  const totalWins = upperFloors * (fBays + sBays * 2 + rBays);
  const hiDetail = totalWins <= 36;

  function addRecessedWin(face, baseD, u, vc, wW, wH, opts = {}) {
    const hw = wW * 0.5, hh = wH * 0.5, p = (uu, vv, ww) => mapPt(face, baseD, uu, vv, ww);
    const wG = 0.032, wF = 0.135;
    // Recessed bronze/warm-lit glazing quad (+w only)
    const gMb = opts.lit ? wGlow : wGlass;
    const gCol = opts.lit ? shadeColor(cLit, 0.78 + rng() * 0.22) : shadeColor(cGlass, 0.92 + rng() * 0.22);
    gMb.addFlatQuad(p(u - hw, vc - hh, wG), p(u + hw, vc - hh, wG), p(u + hw, vc + hh, wG), p(u - hw, vc + hh, wG), gCol);
    // 4 inward-facing reveal jamb quads giving real 10cm recessed shadow depth
    const rCol = shadeColor(cIron, 0.92);
    wIron.addFlatQuad(p(u + hw, vc - hh, wG), p(u + hw, vc - hh, wF), p(u + hw, vc + hh, wF), p(u + hw, vc + hh, wG), rCol);
    wIron.addFlatQuad(p(u - hw, vc - hh, wF), p(u - hw, vc - hh, wG), p(u - hw, vc + hh, wG), p(u - hw, vc + hh, wF), rCol);
    wIron.addFlatQuad(p(u - hw, vc + hh, wG), p(u + hw, vc + hh, wG), p(u + hw, vc + hh, wF), p(u - hw, vc + hh, wF), shadeColor(rCol, 0.75));
    wIron.addFlatQuad(p(u - hw, vc - hh, wF), p(u + hw, vc - hh, wF), p(u + hw, vc - hh, wG), p(u - hw, vc - hh, wG), shadeColor(rCol, 1.15));
    // Vertical mullion (+w quad + optional side) & horizontal transom
    const mW = 0.032, wM = wG + 0.025;
    wIron.addFlatQuad(p(u - mW, vc - hh, wM), p(u + mW, vc - hh, wM), p(u + mW, vc + hh, wM), p(u - mW, vc + hh, wM), cIron);
    if (wH > 1.35 && (hiDetail || opts.front || opts.store)) {
      const trV = opts.store ? vc + wH * 0.25 : vc + wH * 0.14;
      wIron.addFlatQuad(p(u - hw, trV - mW, wM), p(u + hw, trV - mW, wM), p(u + hw, trV + mW, wM), p(u - hw, trV + mW, wM), cIron);
    }
    // Outer stone sill + lintel hood (5-face relief boxes)
    const cw = opts.cw ?? 0.13;
    fBox(wCant, face, baseD, u, vc + hh + cw * 0.45, 0.095, wW + cw * 2, cw * 0.95, 0.19, shadeColor(cCantera, 1.05));
    fBox(wCant, face, baseD, u, vc - hh - 0.055, opts.bal ? 0.07 : 0.115, wW + cw * 2.1, 0.11, opts.bal ? 0.14 : 0.23, shadeColor(cCantera, 0.94));
    // Crisp flat front casing strips flanking jambs (saves hidden faces)
    if (hiDetail || opts.front) {
      wCant.addFlatQuad(p(u - hw - cw, vc - hh, wF), p(u - hw, vc - hh, wF), p(u - hw, vc + hh, wF), p(u - hw - cw, vc + hh, wF), cCantera);
      wCant.addFlatQuad(p(u + hw, vc - hh, wF), p(u + hw + cw, vc - hh, wF), p(u + hw + cw, vc + hh, wF), p(u + hw, vc + hh, wF), cCantera);
      wCant.addFlatQuad(p(u - hw - cw, vc - hh, 0), p(u - hw - cw, vc - hh, wF), p(u - hw - cw, vc + hh, wF), p(u - hw - cw, vc + hh, 0), shadeColor(cCantera, 0.90));
      wCant.addFlatQuad(p(u + hw + cw, vc - hh, wF), p(u + hw + cw, vc - hh, 0), p(u + hw + cw, vc + hh, 0), p(u + hw + cw, vc + hh, wF), shadeColor(cCantera, 0.90));
    }
    if (opts.sunshade) fBox(wWood, face, baseD, u, vc + hh + 0.19, 0.22, wW + 0.28, 0.07, 0.40, shadeColor(cAccent, 0.95));
    if (opts.shutters && hiDetail) {
      const shW = Math.min(0.28, wW * 0.22);
      fBox(wWood, face, baseD, u - hw - shW * 0.55 - cw, vc, 0.06, shW, wH - 0.06, 0.05, cWood);
      fBox(wWood, face, baseD, u + hw + shW * 0.55 + cw, vc, 0.06, shW, wH - 0.06, 0.05, cWood);
    }
  }

  function addBalcony(face, baseD, u, floorY, balW, balP, balH) {
    fBox(wCant, face, baseD, u, floorY + 0.075, balP * 0.5, balW, 0.15, balP, shadeColor(cCantera, 0.96));
    const nCorb = hiDetail ? [-0.36, 0.36] : [0];
    for (const s of nCorb) fBox(wCant, face, baseD, u + balW * s, floorY - 0.09, balP * 0.36, 0.16, 0.20, balP * 0.65, shadeColor(cCantera, 0.85));
    fBox(wIron, face, baseD, u, floorY + 0.15 + balH, balP - 0.055, balW - 0.02, 0.055, 0.07, cIron);
    fBox(wIron, face, baseD, u - balW * 0.48, floorY + 0.15 + balH * 0.5, balP - 0.055, 0.06, balH, 0.06, cIron);
    fBox(wIron, face, baseD, u + balW * 0.48, floorY + 0.15 + balH * 0.5, balP - 0.055, 0.06, balH, 0.06, cIron);
    if (balStyle === 2) {
      fBox(wCant, face, baseD, u, floorY + 0.46, balP - 0.075, balW - 0.10, 0.58, 0.11, shadeColor(cAccent, 0.94));
      fBox(wGlass, face, baseD, u, floorY + 0.87, balP - 0.055, balW - 0.12, 0.26, 0.03, cGlass);
    } else if (balStyle === 1) {
      const nSl = hiDetail ? 4 : 2;
      for (let r = 0; r < nSl; r++) fBox(wWood, face, baseD, u, floorY + 0.34 + r * (0.64 / Math.max(1, nSl - 0.4)), balP - 0.055, balW - 0.10, 0.07, 0.04, shadeColor(cWood, 0.92 + (r % 2) * 0.08));
    } else {
      const nPick = hiDetail ? clamp(Math.floor(balW / 0.32), 4, 8) : 3;
      const p = (uu, vv, ww) => mapPt(face, baseD, uu, vv, ww);
      for (let k = 1; k <= nPick; k++) {
        const pu = u - balW * 0.45 + (k * balW * 0.90) / (nPick + 1);
        wIron.addFlatQuad(p(pu - 0.02, floorY + 0.18, balP - 0.04), p(pu + 0.02, floorY + 0.18, balP - 0.04), p(pu + 0.02, floorY + 0.12 + balH, balP - 0.04), p(pu - 0.02, floorY + 0.12 + balH, balP - 0.04), cIron);
      }
      fBox(wIron, face, baseD, u, floorY + 0.22, balP - 0.055, balW - 0.08, 0.04, 0.05, cIron);
    }
  }

  const flankW = halfW - doorHalfW - 0.55;
  if (flankW >= 1.85) {
    const swW2 = clamp(flankW - 0.72, 1.35, 3.6), swH2 = hasComm ? clamp(gH - 1.15, 2.0, 2.65) : 1.72;
    const swCy = hasComm ? curbH + 0.62 + swH2 * 0.5 : curbH + 1.15 + swH2 * 0.5;
    for (const s of [-1, 1]) {
      const u = s * (doorHalfW + 0.48 + flankW * 0.5 - 0.04);
      if (Math.abs(u) + swW2 * 0.5 < halfW - 0.35) addRecessedWin("+Z", halfD, u, swCy, swW2, swH2, { lit: (seed + s + 2) % 2 === 0, store: hasComm, front: true, cw: 0.15 });
    }
  }

  const fStep = (W - 1.1) / fBays, fWinW = clamp(fStep * 0.58, 1.15, 2.25), balP = clamp(swD * 0.48, 0.68, 0.96);
  for (let f = 1; f < floors; f++) {
    const y0 = fTops[f - 1], fh = fTops[f] - y0, balRow = (floors <= 4 || f % 2 === 1 || variant !== 1);
    const wH = balRow ? clamp(fh - 0.72, 1.85, 2.35) : clamp(fh - 1.18, 1.35, 1.75), wCy = balRow ? y0 + 0.18 + wH * 0.5 : y0 + fh * 0.54;
    for (let i = 0; i < fBays; i++) {
      const u = -(W - 1.1) * 0.5 + (i + 0.5) * fStep, lit = ((f * 17 + i * 31 + seed) % 5) === 0;
      const balHere = balRow && !(f === floors - 1 && variant === 2 && (i === 0 || i === fBays - 1));
      addRecessedWin("+Z", halfD, u, wCy, fWinW, wH, { lit, front: true, bal: balHere, sunshade: !balHere && (style === "tapatia" || style === "patria"), shutters: !balHere && variant === 0 });
      if (balHere) addBalcony("+Z", halfD, u, y0 + 0.04, Math.min(fStep - 0.34, fWinW + 0.52), balP, 0.96);
    }
  }
  const sStep = (D - 1.6) / sBays, sWinW = clamp(sStep * 0.44, 1.05, 1.85);
  for (const face of ["+X", "-X"]) {
    for (let f = 1; f < floors; f++) {
      const y0 = fTops[f - 1], fh = fTops[f] - y0;
      for (let i = 0; i < sBays; i++) {
        addRecessedWin(face, halfW, -(D - 1.6) * 0.5 + (i + 0.5) * sStep, y0 + fh * 0.56, sWinW, clamp(fh - 1.32, 1.25, 1.62), { lit: ((f * 13 + i * 19 + seed + (face === "+X" ? 3 : 7)) % 7) === 0, sunshade: hiDetail && (style === "patria" || style === "tapatia") });
      }
    }
    for (let i = 0; i < Math.min(sBays, 2); i++) addRecessedWin(face, halfW, -(D - 3.2) * 0.5 + (i + 0.5) * ((D - 3.2) / Math.min(sBays, 2)), curbH + gH - 0.88, Math.min(sWinW, 1.35), 0.78, { cw: 0.11 });
  }
  const rStep = (W - 1.6) / rBays, rWinW = clamp(rStep * 0.42, 1.0, 1.65);
  for (let f = 1; f < floors; f++) {
    const y0 = fTops[f - 1], fh = fTops[f] - y0;
    for (let i = 0; i < rBays; i++) addRecessedWin("-Z", halfD, -(W - 1.6) * 0.5 + (i + 0.5) * rStep, y0 + fh * 0.56, rWinW, clamp(fh - 1.35, 1.20, 1.55), { lit: ((f * 23 + i * 11 + seed) % 6) === 0, cw: 0.12 });
  }

  // 4. entrance_main (deeply recessed walkable +Z lobby alcove)
  const gEnt = sc.createMeshGroup("entrance_main");
  const eCant = gEnt.addPrimitive(mCant, "e_cant"), eWood = gEnt.addPrimitive(mWood, "e_wood");
  const eIron = gEnt.addPrimitive(mIron, "e_iron"), eGlass = gEnt.addPrimitive(mGlass, "e_glass");
  const eGlow = gEnt.addPrimitive(mEmis, "e_glow"), eFol = gEnt.addPrimitive(mFol, "e_fol");

  eCant.addBox(0, curbH * 0.5, frontZ - wallT * 0.5, doorW + 0.36, curbH, wallT + 0.34, shadeColor(cPlinth, 1.06));
  const lobLen = alcD - wallT, lobCz = frontZ - wallT - lobLen * 0.5;
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 4; iz++) {
    const tW = (alcHW * 2) / 4, tD = lobLen / 4;
    eCant.addBox(-alcHW + (ix + 0.5) * tW, curbH - 0.015, frontZ - alcD + (iz + 0.5) * tD, tW - 0.012, 0.03, tD - 0.012, (ix + iz) % 2 === 0 ? shadeColor(cCantera, 0.94) : shadeColor(cStuccoAlt, 0.72), { skipBottom: true });
  }
  for (const s of [-1, 1]) {
    eCant.addBox(s * (alcHW + 0.09), curbH + alcH * 0.5, lobCz, 0.18, alcH, lobLen + 0.12, shadeColor(cStucco, 0.88));
    eWood.addBox(s * (alcHW - 0.02), curbH + 0.62, lobCz, 0.04, 1.24, lobLen - 0.08, cWood);
    eWood.addBox(s * (alcHW - 0.035), curbH + 1.26, lobCz, 0.07, 0.06, lobLen - 0.06, shadeColor(cWood, 1.12));
    for (let k = 0; k < 5; k++) eWood.addBox(s * (alcHW - 0.025), curbH + 2.28, frontZ - wallT - 0.30 - (k * (lobLen - 0.60)) / 4, 0.05, 1.85, 0.09, shadeColor(cWood, 0.94 + (k % 2) * 0.08));
    eIron.addBox(s * (alcHW - 0.06), curbH + 2.25, lobCz, 0.10, 0.28, 0.16, cIron);
    eGlow.addBox(s * (alcHW - 0.09), curbH + 2.25, lobCz, 0.06, 0.20, 0.10, cGlow);
  }
  eIron.addBox(alcHW - 0.045, curbH + 1.48, frontZ - wallT - 0.72, 0.06, 0.42, 0.72, shadeColor(cCopper, 0.85));

  const lobCeil = curbH + alcH;
  eCant.addBox(0, lobCeil + 0.07, lobCz, alcHW * 2 + 0.36, 0.14, lobLen + 0.24, shadeColor(cStucco, 0.84));
  for (let i = 0; i < 4; i++) eWood.addBox(0, lobCeil - 0.05, frontZ - wallT - 0.35 - (i * (lobLen - 0.70)) / 3, alcHW * 1.92, 0.10, 0.14, shadeColor(cWood, 0.88));
  for (const lz of [lobCz + 0.65, lobCz - 0.65]) {
    eIron.addBox(0, lobCeil - 0.025, lz, 0.56, 0.05, 0.56, cIron);
    eGlow.addBox(0, lobCeil - 0.055, lz, 0.42, 0.03, 0.42, cGlow);
  }
  const backZ = frontZ - alcD, inDW = Math.min(2.15, alcHW * 1.45), inDH = Math.min(2.55, alcH - 0.55);
  eCant.addBox(0, curbH + alcH * 0.5, backZ - 0.09, alcHW * 2 + 0.36, alcH + 0.12, 0.18, shadeColor(cStucco, 0.82));
  eWood.addBox(0, curbH + inDH * 0.5, backZ + 0.04, inDW + 0.22, inDH + 0.12, 0.10, shadeColor(cWood, 0.90));
  for (const s of [-1, 1]) {
    const lW = inDW * 0.47;
    eGlass.addBox(s * lW * 0.52, curbH + inDH * 0.52, backZ + 0.075, lW - 0.14, inDH - 0.24, 0.03, cGlass);
    eWood.addBox(s * lW * 0.52, curbH + 0.45, backZ + 0.085, lW - 0.08, 0.72, 0.04, shadeColor(cWood, 0.96));
    eIron.addBox(s * 0.12, curbH + 1.08, backZ + 0.12, 0.04, 0.48, 0.05, shadeColor(cCopper, 1.05));
  }
  eGlow.addBox(0, curbH + inDH + 0.26, backZ + 0.06, inDW, 0.30, 0.04, shadeColor(cGlow, 0.82));
  eCant.addBox(-doorHalfW - 0.03, curbH + doorH * 0.5, frontZ - wallT * 0.5, 0.06, doorH, wallT + 0.02, shadeColor(cCantera, 0.90));
  eCant.addBox(doorHalfW + 0.03, curbH + doorH * 0.5, frontZ - wallT * 0.5, 0.06, doorH, wallT + 0.02, shadeColor(cCantera, 0.90));
  eCant.addBox(0, doorTop + 0.03, frontZ - wallT * 0.5, doorW + 0.08, 0.06, wallT + 0.02, shadeColor(cCantera, 0.86));

  const jW = 0.28;
  for (const s of [-1, 1]) {
    const jx = s * (doorHalfW + jW * 0.5), scX = s * (doorHalfW + jW + 0.24);
    eCant.addBox(jx, curbH + 0.34, frontZ + 0.10, jW + 0.08, 0.68, 0.24, shadeColor(cPlinth, 1.08));
    eCant.addBox(jx, curbH + 0.68 + (doorH - 0.68) * 0.5, frontZ + 0.09, jW, doorH - 0.68, 0.20, cCantera);
    eCant.addBox(jx, doorTop - 0.06, frontZ + 0.13, jW + 0.10, 0.14, 0.26, shadeColor(cCantera, 1.08));
    eIron.addLathe(scX, curbH + 2.02, frontZ + 0.14, [[0.05, 0], [0.09, 0.08], [0.10, 0.25], [0.04, 0.34]], 7, cIron, { groundY: curbH });
    eGlow.addSphere(scX, curbH + 2.18, frontZ + 0.16, 0.075, 0.095, 0.075, 5, 6, cGlow, { groundY: curbH });
    const ux = s * (doorHalfW + jW + 0.42);
    if (Math.abs(ux) + 0.28 < halfW) {
      eCant.addLathe(ux, curbH, frontZ + 0.38, [[0.12, 0], [0.17, 0.10], [0.23, 0.36], [0.18, 0.46]], 7, cPot, { groundY: curbH });
      eFol.addSphere(ux, curbH + 0.62, frontZ + 0.38, 0.19, 0.21, 0.19, 5, 6, cFol, { groundY: curbH });
    }
  }
  eCant.addBox(0, doorTop + 0.16, frontZ + 0.12, doorW + jW * 2 + 0.22, 0.24, 0.28, shadeColor(cCantera, 1.05));
  eCant.addBox(0, doorTop + 0.18, frontZ + 0.27, 0.26, 0.32, 0.07, shadeColor(cCantera, 1.12));
  eIron.addBox(0, doorTop + 0.32, frontZ + 0.56, doorW + 1.12, 0.08, 1.02, cIron);
  eWood.addBox(0, doorTop + 0.26, frontZ + 0.54, doorW + 0.96, 0.04, 0.90, cWood);
  eIron.addBox(doorHalfW + jW + 0.24, curbH + 1.56, frontZ + 0.04, 0.30, 0.20, 0.04, cIron);
  eGlow.addBox(doorHalfW + jW + 0.24, curbH + 1.56, frontZ + 0.068, 0.18, 0.08, 0.015, cTrim);

  // 5. azotea_roof_parapet
  const gRoof = sc.createMeshGroup("azotea_roof_parapet");
  const rRoof = gRoof.addPrimitive(mRoof, "r_deck"), rCant = gRoof.addPrimitive(mCant, "r_cant");
  const rIron = gRoof.addPrimitive(mIron, "r_iron"), rMet = gRoof.addPrimitive(mMet, "r_met"), rStuc = gRoof.addPrimitive(mStuc, "r_stuc");
  const parT = 0.28, inW = W - parT * 2, inD = D - parT * 2, deckY = azY + 0.14;

  rRoof.addBox(0, azY + 0.07, 0, W - parT * 1.4, 0.14, D - parT * 1.4, cRoof, { skipBottom: true });
  rRoof.addBox(0, azY + 0.20, inD * 0.5 - 0.07, inW, 0.14, 0.14, shadeColor(cRoof, 0.88));
  rRoof.addBox(0, azY + 0.20, -inD * 0.5 + 0.07, inW, 0.14, 0.14, shadeColor(cRoof, 0.88));
  rRoof.addBox(inW * 0.5 - 0.07, azY + 0.20, 0, 0.14, 0.14, inD - 0.24, shadeColor(cRoof, 0.88));
  rRoof.addBox(-inW * 0.5 + 0.07, azY + 0.20, 0, 0.14, 0.14, inD - 0.24, shadeColor(cRoof, 0.88));

  const pbH = parH - 0.09, pbCy = azY + pbH * 0.5, cpCy = H - 0.045;
  rStuc.addBox(0, pbCy, halfD - parT * 0.5, W, pbH, parT, shadeColor(cStucco, 0.96));
  rStuc.addBox(0, pbCy, -halfD + parT * 0.5, W, pbH, parT, shadeColor(cStucco, 0.92));
  rStuc.addBox(-halfW + parT * 0.5, pbCy, 0, parT, pbH, D - parT * 2, shadeColor(cStucco, 0.94));
  rStuc.addBox(halfW - parT * 0.5, pbCy, 0, parT, pbH, D - parT * 2, shadeColor(cStucco, 0.94));
  rCant.addBox(0, cpCy, halfD - parT * 0.5, W + 0.08, 0.09, parT + 0.10, cCantera);
  rCant.addBox(0, cpCy, -halfD + parT * 0.5, W + 0.08, 0.09, parT + 0.10, cCantera);
  rCant.addBox(-halfW + parT * 0.5, cpCy, 0, parT + 0.10, 0.09, D - parT * 2, cCantera);
  rCant.addBox(halfW - parT * 0.5, cpCy, 0, parT + 0.10, 0.09, D - parT * 2, cCantera);
  for (const sx of [-1, 1]) rIron.addBox(sx * (halfW - 0.85), azY + 0.24, -halfD - 0.12, 0.16, 0.12, 0.28, cIron);

  const bh = Math.min(floors >= 4 ? 2.10 : 1.72, Math.max(1.25, maxEqY - deckY - 0.12));
  const bhW = clamp(W * 0.28, 2.3, 3.6), bhD = clamp(D * 0.24, 2.4, 3.8);
  const bhX = -halfW + parT + 0.85 + bhW * 0.5, bhZ = -halfD + parT + 0.85 + bhD * 0.5;
  rStuc.addBox(bhX, deckY + bh * 0.5, bhZ, bhW, bh, bhD, shadeColor(cStucco, 0.92));
  rCant.addBox(bhX, deckY + bh + 0.06, bhZ, bhW + 0.22, 0.12, bhD + 0.22, cCantera);
  rIron.addBox(bhX, deckY + Math.min(1.66, bh - 0.24) * 0.5, bhZ + bhD * 0.5 + 0.03, 0.92, Math.min(1.66, bh - 0.24), 0.07, cIron);

  const tinX = clamp(halfW - parT - 1.55, bhX + bhW * 0.5 + 1.3, halfW - 1.2), tinZ = -halfD + parT + 1.55;
  const tStandH = Math.min(0.68, Math.max(0.32, maxEqY - deckY - 1.22)), tR = 0.62, tH = Math.min(1.06, maxEqY - deckY - tStandH - 0.14);
  rCant.addBox(tinX, deckY + 0.05, tinZ, 1.48, 0.10, 1.48, cConc);
  for (const sx of [-0.54, 0.54]) for (const sz of [-0.54, 0.54]) rIron.addBox(tinX + sx, deckY + 0.10 + tStandH * 0.5, tinZ + sz, 0.07, tStandH, 0.07, cIron);
  rIron.addBox(tinX, deckY + 0.10 + tStandH, tinZ, 1.22, 0.06, 1.22, cIron);
  addOrientedCyl(rIron, [tinX - 0.54, deckY + 0.12, tinZ - 0.54], [tinX + 0.54, deckY + 0.08 + tStandH, tinZ - 0.54], 0.024, 0.024, 5, cIron, deckY);
  const tY0 = deckY + 0.13 + tStandH;
  rRoof.addLathe(tinX, tY0, tinZ, [[0.54, 0], [tR, 0.05], [tR, tH * 0.26], [tR + 0.035, tH * 0.30], [tR, tH * 0.34], [tR, tH * 0.62], [tR + 0.035, tH * 0.66], [tR, tH * 0.70], [tR * 0.88, tH * 0.92], [0.24, tH], [0.24, tH + 0.07], [0.02, tH + 0.08]], 12, cTinaco, { groundY: deckY });
  rMet.addCylinder(tinX - 0.36, deckY + 0.10, tinZ + 0.38, 0.028, 0.028, tStandH + 0.18, 6, cCopper);

  const solX = clamp(W * 0.12, -halfW + 2.2, halfW - 2.2), solZ = clamp(D * 0.10, -halfD + 2.2, halfD - 2.2);
  const solW = 1.65, solTY = Math.min(deckY + 0.96, maxEqY - 0.32), solLY = deckY + 0.24;
  for (const lx of [-solW * 0.42, solW * 0.42]) {
    rIron.addBox(solX + lx, deckY + (solTY - deckY) * 0.5, solZ - 0.45, 0.055, solTY - deckY, 0.055, cIron);
    rIron.addBox(solX + lx, deckY + 0.16, solZ + 0.72, 0.055, 0.32, 0.055, cIron);
    addOrientedCyl(rIron, [solX + lx, solTY - 0.10, solZ - 0.45], [solX + lx, solLY, solZ + 0.72], 0.028, 0.028, 5, cIron, deckY);
  }
  rIron.addBox(solX, solLY, solZ + 0.72, solW, 0.06, 0.08, cIron);
  addOrientedCyl(rMet, [solX - solW * 0.52, solTY, solZ - 0.45], [solX + solW * 0.52, solTY, solZ - 0.45], 0.24, 0.24, 12, cSteel, deckY);
  for (let i = 0; i < 8; i++) {
    const tx = solX - solW * 0.42 + (i * solW * 0.84) / 7;
    addOrientedCyl(rMet, [tx, solTY - 0.08, solZ - 0.36], [tx, solLY + 0.04, solZ + 0.70], 0.036, 0.036, 6, cTube, deckY);
  }

  const hX = -halfW + parT + 1.45, hZ = halfD - parT - 1.35;
  rCant.addBox(hX, deckY + 0.06, hZ, 1.06, 0.12, 0.64, cConc);
  rMet.addBox(hX, deckY + 0.48, hZ, 0.92, 0.72, 0.46, shadeColor(cSteel, 0.88));
  rIron.addBox(hX - 0.16, deckY + 0.48, hZ + 0.24, 0.44, 0.44, 0.04, cIron);
  for (let g = -1; g <= 1; g++) rIron.addBox(hX - 0.16, deckY + 0.48 + g * 0.11, hZ + 0.27, 0.40, 0.024, 0.02, shadeColor(cIron, 1.25));

  const chX = halfW - parT - 1.25, chZ = halfD - parT - 1.45, chH = Math.min(1.02, maxEqY - deckY - 0.25);
  rCant.addBox(chX, deckY + chH * 0.5, chZ, 0.58, chH, 0.58, shadeColor(cPlinth, 1.08));
  rCant.addBox(chX, deckY + chH + 0.05, chZ, 0.74, 0.10, 0.74, cCantera);
  rIron.addBox(chX, deckY + chH + 0.24, chZ, 0.66, 0.05, 0.66, cIron);

  // Adaptive architectural micro-detail strictly targeting [7650, 10200] tris
  const targetTris = 7750 + (seed % 1100);
  if (sceneTris(sc) < targetTris) {
    const nD = clamp(Math.floor((W - 1.0) / 0.52), 10, 32);
    for (let i = 0; i < nD && sceneTris(sc) < targetTris; i++) {
      const dx = -(W - 1.0) * 0.5 + ((i + 0.5) * (W - 1.0)) / nD;
      fBox(rCant, "+Z", halfD, dx, azY - 0.40, 0.07, 0.15, 0.13, 0.10, shadeColor(cCantera, 1.04));
      fBox(rCant, "-Z", halfD, -dx, azY - 0.40, 0.07, 0.15, 0.13, 0.10, shadeColor(cCantera, 0.96));
    }
  }
  if (sceneTris(sc) < targetTris) {
    const pvX0 = clamp(-0.8, -halfW + 1.8, halfW - 3.6), pvZ0 = clamp(halfD - parT - 2.65, -halfD + 3.2, halfD - 2.1);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      if (sceneTris(sc) >= targetTris) break;
      const px = pvX0 + c * 1.18, pz = pvZ0 - r * 1.04;
      if (Math.abs(px) > halfW - 0.95 || Math.abs(pz) > halfD - 0.95) continue;
      rIron.addBox(px, deckY + 0.22, pz - 0.22, 0.06, 0.44, 0.06, cIron);
      rIron.addBox(px, deckY + 0.12, pz + 0.22, 0.06, 0.24, 0.06, cIron);
      rIron.addBox(px, deckY + 0.36, pz, 1.02, 0.05, 0.68, cTube);
      rMet.addBox(px, deckY + 0.39, pz, 0.94, 0.02, 0.60, shadeColor(cIron, 0.92));
    }
  }
  if (sceneTris(sc) < targetTris) {
    const need = targetTris - sceneTris(sc), maxT = clamp(Math.ceil(need / 10), 16, 280);
    const cols = clamp(Math.round(Math.sqrt(maxT * (inW / inD))), 4, 18), rows = clamp(Math.ceil(maxT / cols), 4, 18);
    const dx = inW / (cols + 1), dz = inD / (rows + 1);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (sceneTris(sc) >= targetTris) break;
      const tx = -inW * 0.5 + (c + 1) * dx, tz = -inD * 0.5 + (r + 1) * dz;
      if (Math.abs(tx - bhX) < bhW * 0.56 && Math.abs(tz - bhZ) < bhD * 0.56) continue;
      rCant.addBox(tx, deckY + 0.02, tz, Math.min(0.42, dx * 0.72), 0.036, Math.min(0.42, dz * 0.72), shadeColor(cConc, 0.90 + ((r + c) % 3) * 0.05), { skipBottom: true });
    }
  }
  // If still short (smallest 2-story block), add parapet cornice blocks on ±X sides & extra terrace rail posts
  if (sceneTris(sc) < targetTris) {
    const nS = clamp(Math.ceil((targetTris - sceneTris(sc)) / 20), 8, 80);
    for (let i = 0; i < nS && sceneTris(sc) < targetTris; i++) {
      const u = -(D - 1.4) * 0.5 + (i * (D - 1.4)) / Math.max(1, nS - 1);
      fBox(rCant, "+X", halfW, u, azY - 0.39, 0.06, 0.14, 0.12, 0.09, shadeColor(cCantera, 1.02));
      fBox(rCant, "-X", halfW, -u, azY - 0.39, 0.06, 0.14, 0.12, 0.09, shadeColor(cCantera, 0.94));
    }
  }
  if (sceneTris(sc) < targetTris) {
    const nL = clamp(Math.ceil((targetTris - sceneTris(sc)) / 10), 6, 80);
    for (let i = 0; i < nL && sceneTris(sc) < targetTris; i++) {
      const lx = -halfW + 0.7 + (i * (W - 1.4)) / Math.max(1, nL - 1);
      rIron.addBox(lx, H + 0.18, halfD - parT * 0.5, 0.045, 0.36, 0.045, cIron, { skipBottom: true });
    }
  }

  sc.addNode({ name: "banqueta_018m_curb", mesh: gBanq.index, isRoot: true });
  sc.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  sc.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  sc.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  sc.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = sc.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: uiHex, parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(2)), heightM: Number(doorH.toFixed(2)), position: [0, 0.18, Number(frontZ.toFixed(2))] }],
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  return { id: SHARD.id, glbPath, manifestPath, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[" + res.id + "] Built " + path.basename(res.glbPath) + " | " + res.stats.triangles + " tris | " + res.stats.vertices + " verts | " + res.stats.kb + " KB | minY=" + res.stats.bboxMin[1] + " | maxY=" + res.stats.bboxMax[1]);
}
