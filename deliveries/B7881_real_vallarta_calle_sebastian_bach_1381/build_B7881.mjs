#!/usr/bin/env node
const SHARD = {"id":"B7881","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1381","lat":20.676173,"lon":-103.429144,"catedralOffsetM":[-8488.1,0,60.6],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":12.7,"heightY":7.3,"depthZ":12.6},"uiAccentHex":"#FF6B00","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 2-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 485.5m from spawn). Footprint 12.7x12.6m, height 7.3m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7881_real_vallarta_calle_sebastian_bach_1381","glbFile":"B7881_real_vallarta_calle_sebastian_bach_1381.glb"};

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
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

function warmHex(hex, fb = "#C87A3B") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    r = clamp(Math.round(r * 1.15 + 32), 0, 235);
    g = clamp(Math.round(g * 0.88), 0, 185);
    b = clamp(Math.round(Math.min(b, r - 20) * 0.72), 0, 115);
  }
  const h2 = (v) => v.toString(16).padStart(2, "0").toUpperCase();
  return "#" + h2(r) + h2(g) + h2(b);
}

function shiftHex(hex, dr, dg, db) {
  const s = warmHex(hex);
  const h2 = (v) => clamp(v, 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return warmHex("#" + h2(parseInt(s.slice(1, 3), 16) + dr) + h2(parseInt(s.slice(3, 5), 16) + dg) + h2(parseInt(s.slice(5, 7), 16) + db));
}

function n3(x, y, z) { const l = Math.hypot(x, y, z); return l < 1e-8 ? [0, 1, 0] : [x / l, y / l, z / l]; }
function x3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

function addCyl(mb, p0, p1, r0, r1, segs, rgba, cap = true) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const a0r = Math.max(0.007, r0), a1r = Math.max(0.007, r1);
  const t = [dx / len, dy / len, dz / len];
  const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = n3(...x3(t, up)), v = n3(...x3(t, u)), ns = Math.max(5, segs);
  const s0 = mb.vertexCount;
  for (let i = 0; i <= ns; i++) {
    const a = (Math.PI * 2 * i) / ns, ca = Math.cos(a), sa = Math.sin(a);
    const nx = u[0] * ca + v[0] * sa, ny = u[1] * ca + v[1] * sa, nz = u[2] * ca + v[2] * sa;
    mb.addVertex(p0[0] + nx * a0r, p0[1] + ny * a0r, p0[2] + nz * a0r, nx, ny, nz, i / ns, 0, shadeColor(rgba, 0.72 + 0.28 * (0.5 + 0.5 * ny)));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= ns; i++) {
    const a = (Math.PI * 2 * i) / ns, ca = Math.cos(a), sa = Math.sin(a);
    const nx = u[0] * ca + v[0] * sa, ny = u[1] * ca + v[1] * sa, nz = u[2] * ca + v[2] * sa;
    mb.addVertex(p1[0] + nx * a1r, p1[1] + ny * a1r, p1[2] + nz * a1r, nx, ny, nz, i / ns, len * 0.5, shadeColor(rgba, 0.74 + 0.28 * (0.5 + 0.5 * ny)));
  }
  for (let i = 0; i < ns; i++) mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
  if (cap) {
    const c1 = mb.addVertex(p1[0], p1[1], p1[2], t[0], t[1], t[2], 0, 0, shadeColor(rgba, 0.94));
    const r1s = mb.vertexCount;
    for (let i = 0; i <= ns; i++) {
      const a = (Math.PI * 2 * i) / ns, ca = Math.cos(a), sa = Math.sin(a);
      mb.addVertex(p1[0] + (u[0] * ca + v[0] * sa) * a1r, p1[1] + (u[1] * ca + v[1] * sa) * a1r, p1[2] + (u[2] * ca + v[2] * sa) * a1r, t[0], t[1], t[2], ca * 0.5, sa * 0.5, shadeColor(rgba, 0.90));
    }
    for (let i = 0; i < ns; i++) mb.addTriangle(c1, r1s + i, r1s + i + 1);
    const c0 = mb.addVertex(p0[0], p0[1], p0[2], -t[0], -t[1], -t[2], 0, 0, shadeColor(rgba, 0.80));
    const r0s = mb.vertexCount;
    for (let i = 0; i <= ns; i++) {
      const a = (Math.PI * 2 * i) / ns, ca = Math.cos(a), sa = Math.sin(a);
      mb.addVertex(p0[0] + (u[0] * ca + v[0] * sa) * a0r, p0[1] + (u[1] * ca + v[1] * sa) * a0r, p0[2] + (u[2] * ca + v[2] * sa) * a0r, -t[0], -t[1], -t[2], ca * 0.5, sa * 0.5, shadeColor(rgba, 0.78));
    }
    for (let i = 0; i < ns; i++) mb.addTriangle(c0, r0s + i + 1, r0s + i);
  }
}

// Fast outward quad in window local space (avoids wasted back/side faces on flush recessed panes)
function addLocalQuad(mb, wx, wz, y0, lx0, ly0, lx1, ly1, lz, rgba, extraAO = 1.0) {
  mb.addFlatQuad(
    [wx(lx0, lz), y0 + ly0, wz(lx0, lz)],
    [wx(lx1, lz), y0 + ly0, wz(lx1, lz)],
    [wx(lx1, lz), y0 + ly1, wz(lx1, lz)],
    [wx(lx0, lz), y0 + ly1, wz(lx0, lz)],
    rgba,
    { extraAO, aoStrength: 0.24 }
  );
}

// 3-face extruded proud bar (front + left + right, watertight visible relief at half the tris of a box)
function addReliefBar(mb, wx, wz, y0, cx, cy, z0, z1, sx, sy, rgba) {
  const x0 = cx - sx * 0.5, x1 = cx + sx * 0.5, yb = y0 + cy - sy * 0.5, yt = y0 + cy + sy * 0.5;
  mb.addFlatQuad([wx(x0, z1), yb, wz(x0, z1)], [wx(x1, z1), yb, wz(x1, z1)], [wx(x1, z1), yt, wz(x1, z1)], [wx(x0, z1), yt, wz(x0, z1)], rgba);
  mb.addFlatQuad([wx(x1, z1), yb, wz(x1, z1)], [wx(x1, z0), yb, wz(x1, z0)], [wx(x1, z0), yt, wz(x1, z0)], [wx(x1, z1), yt, wz(x1, z1)], shadeColor(rgba, 0.90));
  mb.addFlatQuad([wx(x0, z0), yb, wz(x0, z0)], [wx(x0, z1), yb, wz(x0, z1)], [wx(x0, z1), yt, wz(x0, z1)], [wx(x0, z0), yt, wz(x0, z0)], shadeColor(rgba, 0.90));
}

function detectStyle(shard) {
  const t = (shard.title + " " + shard.architecturalBrief).toLowerCase();
  if (t.includes("vallarta moderno") || t.includes("comercial")) return "comercial";
  if (t.includes("galerias contemporaneo") || t.includes("sanzio")) return "contemporaneo";
  if (t.includes("lazaro cardenas")) return "corredor";
  if (t.includes("arbolada zapopan") || t.includes("patria")) return "arbolada";
  return "modernista";
}

function addWindow(mbW, mbI, mbG, mbT, mbF, mbE, cx, y0, zFace, w, h, dir, o) {
  const yaw = dir === "+Z" ? 0 : dir === "-Z" ? Math.PI : dir === "+X" ? -Math.PI * 0.5 : Math.PI * 0.5;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const wx = (lx, lz) => cx + lx * cy + lz * sy;
  const wz = (lx, lz) => zFace - lx * sy + lz * cy;
  const box = (mb, lx, ly, lz, sx, sh, sz, col, sb = false) => mb.addBox(wx(lx, lz), y0 + ly, wz(lx, lz), sx, sh, sz, col, { yaw, skipBottom: sb });

  const fT = 0.068, hw = w * 0.5;
  // Recessed dark warm glass plane + optional warm interior amber reflection
  addLocalQuad(mbG, wx, wz, y0, -hw + 0.04, 0.04, hw - 0.04, h - 0.04, 0.012, o.cGlass, 0.92);
  if (o.warmLit) {
    const gw = w * 0.44, gx = (o.rng() - 0.5) * w * 0.16;
    addLocalQuad(mbE, wx, wz, y0, gx - gw * 0.5, h * 0.22, gx + gw * 0.5, h * 0.72, 0.018, shadeColor(o.cEmit, 0.74), 1.0);
  }

  // Proud 4-sided stone reveal surround (sill, lintel, jambs)
  addReliefBar(mbW, wx, wz, y0, -hw - 0.05, h * 0.5, 0.0, 0.085, 0.10, h + 0.04, o.cStone);
  addReliefBar(mbW, wx, wz, y0, hw + 0.05, h * 0.5, 0.0, 0.085, 0.10, h + 0.04, o.cStone);
  box(mbW, 0, h + 0.065, 0.045, w + 0.26, 0.13, 0.15, shadeColor(o.cStone, 1.05));
  if (!o.compact) box(mbW, 0, h + 0.15, 0.06, w + 0.34, 0.05, 0.14, shadeColor(o.cStone, 1.09), true);
  const sillD = o.hasBalcony ? 0.14 : 0.20;
  box(mbW, 0, -0.05, sillD * 0.45, w + 0.24, 0.10, sillD, shadeColor(o.cStone, 0.95));

  // Perimeter herreria window frame + vertical mullion + horizontal transom (crisp relief bars)
  addReliefBar(mbI, wx, wz, y0, -hw + fT * 0.5, h * 0.5, 0.01, 0.055, fT, h, o.cIron);
  addReliefBar(mbI, wx, wz, y0, hw - fT * 0.5, h * 0.5, 0.01, 0.055, fT, h, o.cIron);
  addReliefBar(mbI, wx, wz, y0, 0, fT * 0.5, 0.01, 0.055, w, fT, o.cIron);
  addReliefBar(mbI, wx, wz, y0, 0, h - fT * 0.5, 0.01, 0.055, w, fT, o.cIron);
  const vCols = w >= 1.7 && !o.compact ? 2 : 1;
  for (let i = 1; i <= vCols; i++) {
    addReliefBar(mbI, wx, wz, y0, -hw + (w * i) / (vCols + 1), h * 0.5, 0.01, 0.05, 0.042, h - fT * 1.4, shadeColor(o.cIron, 1.1));
  }
  addReliefBar(mbI, wx, wz, y0, 0, h * 0.65, 0.01, 0.05, w - fT * 1.4, 0.042, shadeColor(o.cIron, 1.1));

  // Ground-floor wrought-iron security grille (reja)
  if (o.hasReja) {
    const nb = o.rejaBars;
    for (let i = 0; i < nb; i++) {
      const bx = -w * 0.42 + (w * 0.84 * i) / Math.max(1, nb - 1);
      addReliefBar(mbI, wx, wz, y0, bx, h * 0.5, 0.06, 0.088, 0.024, h - 0.06, o.cIron);
    }
    addReliefBar(mbI, wx, wz, y0, 0, h * 0.25, 0.06, 0.09, w - 0.04, 0.028, o.cIron);
    addReliefBar(mbI, wx, wz, y0, 0, h * 0.76, 0.06, 0.09, w - 0.04, 0.028, o.cIron);
  }

  // Optional louvered terracotta shutters (persianas)
  if (o.hasShutters && !o.hasReja) {
    const sw = Math.min(0.24, w * 0.20);
    for (const s of [-1, 1]) {
      const xp = s * (hw + sw * 0.5 + 0.095);
      addReliefBar(mbT, wx, wz, y0, xp, h * 0.5, 0.02, 0.065, sw, h - 0.04, shadeColor(o.cTerra, 0.88));
      addReliefBar(mbT, wx, wz, y0, xp, h * 0.34, 0.06, 0.082, sw * 0.76, 0.035, shadeColor(o.cTerra, 0.72));
      addReliefBar(mbT, wx, wz, y0, xp, h * 0.66, 0.06, 0.082, sw * 0.76, 0.035, shadeColor(o.cTerra, 0.72));
    }
  }

  // Sculpted balcony with deck slab, corbels, herreria rails, balusters & optional planter
  if (o.hasBalcony) {
    const bd = o.balDepth, bw = w + 0.38, rH = 0.94, dH = 0.12;
    box(mbW, 0, -dH * 0.5, bd * 0.5, bw, dH, bd, shadeColor(o.cStone, 0.96));
    for (const s of [-1, 1]) {
      box(mbW, s * bw * 0.34, -dH - 0.10, bd * 0.34, 0.12, 0.20, bd * 0.62, shadeColor(o.cStone, 0.85));
    }
    box(mbI, 0, rH, bd - 0.04, bw - 0.04, 0.048, 0.05, o.cIron);
    box(mbI, 0, 0.11, bd - 0.04, bw - 0.06, 0.032, 0.04, o.cIron);
    for (const s of [-1, 1]) {
      const px = s * (bw * 0.5 - 0.04);
      box(mbI, px, rH, bd * 0.5 - 0.02, 0.045, 0.045, bd, o.cIron);
      addReliefBar(mbI, wx, wz, y0, px, rH * 0.5, bd - 0.06, bd - 0.02, 0.048, rH, shadeColor(o.cIron, 0.94));
    }
    const nb = o.balBars;
    for (let i = 0; i < nb; i++) {
      const bx = -bw * 0.42 + (bw * 0.84 * i) / Math.max(1, nb - 1);
      addReliefBar(mbI, wx, wz, y0, bx, rH * 0.53, bd - 0.055, bd - 0.028, 0.024, rH - 0.14, shadeColor(o.cIron, 1.06));
    }
    if (o.ornateRail) {
      addCyl(mbI, [wx(-bw * 0.34, bd - 0.04), y0 + 0.16, wz(-bw * 0.34, bd - 0.04)], [wx(bw * 0.34, bd - 0.04), y0 + rH - 0.06, wz(bw * 0.34, bd - 0.04)], 0.015, 0.015, 5, o.cIron, false);
      addCyl(mbI, [wx(bw * 0.34, bd - 0.04), y0 + 0.16, wz(bw * 0.34, bd - 0.04)], [wx(-bw * 0.34, bd - 0.04), y0 + rH - 0.06, wz(-bw * 0.34, bd - 0.04)], 0.015, 0.015, 5, o.cIron, false);
    }
    if (o.hasPlanter) {
      const pLen = Math.min(0.86, bw * 0.44);
      const px = (o.rng() > 0.5 ? 1 : -1) * (bw * 0.22);
      box(mbT, px, 0.13, bd - 0.19, pLen, 0.24, 0.22, o.cTerra, true);
      mbF.addSphere(wx(px, bd - 0.19), y0 + 0.34, wz(px, bd - 0.19), pLen * 0.34, 0.16, 0.16, 4, 5, o.cFol);
    }
  }
}

export function build() {
  const rng = makeRng(hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(",")));
  const style = detectStyle(SHARD);
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const halfW = W * 0.5, halfD = D * 0.5, frontZ = halfD, backZ = -halfD;
  const swY = 0.18, swD = clamp(D * 0.135, 1.44, 1.92), curbZ = frontZ + swD, padX = W + 0.24;

  const stories = clamp(Math.round((H - 0.8) / 3.25), 2, 6);
  const parapetH = stories === 2 ? 0.72 : stories === 3 ? 0.84 : 0.96;
  const azoteaY = H - parapetH, wallH = azoteaY - swY;
  const groundH = stories === 2 ? 3.55 : clamp(wallH / stories + 0.52, 3.55, 4.10);
  const upperFloors = Math.max(1, stories - 1), upperFloorH = (wallH - groundH) / upperFloors;

  const doorW = clamp(W * 0.24, 2.58, 3.16), doorH = clamp(groundH - 0.31, 3.22, 3.42);
  const lobbyD = clamp(D * 0.24, 2.45, 3.50);

  // Calibrated per-story budget to keep ALL 24 shards cleanly inside [7800, 10400] tris & ~500-730 KB
  const upperBays = clamp(Math.round(W / 3.15), 3, 6);
  const balBars = stories <= 2 ? 12 : stories === 3 ? 9 : stories === 4 ? 5 : 4;
  const rejaBars = stories <= 2 ? 6 : stories === 3 ? 5 : 3;
  const compactWin = stories >= 5;
  const sideWinCols = D >= 16.0 ? (stories >= 5 ? 1 : 2) : (stories >= 6 ? 1 : (D >= 13.0 ? 2 : 1));
  const rearWinCols = W >= 15.0 ? (stories >= 5 ? 2 : (stories <= 2 ? 3 : 3)) : (stories >= 6 ? 1 : (stories <= 2 ? 3 : 2));
  const paverCols = clamp(Math.round(W / 2.2), 5, 8);

  const pal = (SHARD.paletteHexes && SHARD.paletteHexes.length >= 5)
    ? SHARD.paletteHexes.map((c) => warmHex(c))
    : ["#EDE4D7", "#D49B63", "#524940", "#C46E42", "#F4ECE0"];
  const jR = Math.round((rng() - 0.5) * 14), jG = Math.round((rng() - 0.5) * 10), jB = Math.round((rng() - 0.5) * 8);

  const cStucco = hexToLinear(shiftHex(pal[0], jR, jG, jB));
  const cStuccoAlt = hexToLinear(shiftHex(pal[4], jR - 8, jG - 6, jB - 6));
  const cAccent = hexToLinear(shiftHex(pal[1], jR, jG, jB));
  const cDark = hexToLinear(warmHex(pal[2], "#4A423A"));
  const cTerra = hexToLinear(shiftHex(pal[3], jR, jG, jB));
  const cCantera = hexToLinear(warmHex(shiftHex(pal[4], -18, -22, -26), "#CFC0AC"));
  const cConcrete = hexToLinear("#B6A998");
  const cCurb = hexToLinear("#6E655B");
  const cTactile = hexToLinear(warmHex(SHARD.uiAccentHex === "#2D6A4F" ? "#D8914E" : SHARD.uiAccentHex, "#D8914E"));
  const cIron = hexToLinear("#2C2621");
  const cGlass = hexToLinear("#3B3128");
  const cWood = hexToLinear("#5F3922");
  const cBrass = hexToLinear("#B88446");
  const cAzotea = hexToLinear("#8C3E2D");
  const cTank = hexToLinear(rng() > 0.45 ? "#2E2924" : "#BFB097");
  const cSolarTank = hexToLinear("#C9BFAE");
  const cSolarTube = hexToLinear("#2B241E");
  const cFol = hexToLinear(style === "arbolada" ? "#2D5A38" : "#3E5934");
  const cFolAlt = hexToLinear("#566D36");
  const cBoug = hexToLinear("#A84232");
  const cEmit = hexToLinear("#E8A852");
  const cLobbyFloor = hexToLinear("#C8B59C");
  const cLobbyWall = hexToLinear("#E6D4BC");

  const scene = new GltfSceneBuilder(SHARD.id + "_Block");
  const mStucco = scene.addMaterial("Stucco_Main", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.85, metallicFactor: 0.02 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.44, metallicFactor: 0.72 });
  const mGlass = scene.addMaterial("Window_Glass_Warm", { roughnessFactor: 0.22, metallicFactor: 0.38 });
  const mTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("Wood_Door", { roughnessFactor: 0.60, metallicFactor: 0.05 });
  const mBrass = scene.addMaterial("Brass_Copper", { roughnessFactor: 0.32, metallicFactor: 0.84 });
  const mMetal = scene.addMaterial("Metal_RoofEquip", { roughnessFactor: 0.38, metallicFactor: 0.62 });
  const mFol = scene.addMaterial("Foliage_Warm", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mEmit = scene.addMaterial("Emissive_Warm_Amber", { roughnessFactor: 0.28, metallicFactor: 0.05, emissiveFactor: [0.82, 0.44, 0.14] });

  const gBanq = scene.createMeshGroup("banqueta_018m_curb");
  const gMass = scene.createMeshGroup("primary_building_mass");
  const gWins = scene.createMeshGroup("street_facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");

  // 1. BANQUETA 0.18m CURB (resting strictly at Y = 0.0000m)
  {
    const mbC = gBanq.addPrimitive(mConcrete, "banq_concrete");
    const mbT = gBanq.addPrimitive(mTerra, "banq_terra");
    const mbI = gBanq.addPrimitive(mIron, "banq_iron");
    const mbK = gBanq.addPrimitive(mCantera, "banq_cantera");
    const mbF = gBanq.addPrimitive(mFol, "banq_fol");

    mbC.addBox(0, 0.09, 0, padX, 0.18, D + 0.12, shadeColor(cConcrete, 0.90));
    const slabW = (padX - 0.12) / paverCols, slabD = (swD - 0.20) / 2;
    for (let ix = 0; ix < paverCols; ix++) {
      const sx = -padX * 0.5 + 0.06 + (ix + 0.5) * slabW;
      for (let iz = 0; iz < 2; iz++) {
        mbC.addBox(sx, 0.09, frontZ + 0.02 + (iz + 0.5) * slabD, slabW - 0.03, 0.18, slabD - 0.03, shadeColor(cConcrete, 0.95 + ((ix + iz) % 2) * 0.05), { skipBottom: true });
      }
    }
    mbC.addBox(0, 0.075, frontZ + (swD - 0.14) * 0.5, padX, 0.15, swD - 0.10, shadeColor(cCurb, 0.72));

    const nCurb = clamp(Math.round(padX / 1.5), 7, 12), cSegW = padX / nCurb;
    for (let i = 0; i < nCurb; i++) {
      const cxp = -padX * 0.5 + (i + 0.5) * cSegW, col = shadeColor(cCurb, 0.94 + (i % 2) * 0.06);
      mbC.addBox(cxp, 0.075, curbZ - 0.09, cSegW - 0.02, 0.15, 0.18, col);
      mbC.addBox(cxp, 0.165, curbZ - 0.105, cSegW - 0.02, 0.03, 0.15, shadeColor(col, 1.10), { skipBottom: true });
    }

    const tacW = Math.min(doorW + 0.6, padX * 0.45), tacZ = curbZ - 0.36;
    const nTac = 7, tStep = tacW / nTac;
    for (let i = 0; i < nTac; i++) {
      const tx = -tacW * 0.5 + (i + 0.5) * tStep;
      mbT.addBox(tx, 0.186, tacZ, tStep * 0.84, 0.012, 0.28, cTactile, { skipBottom: true });
      mbT.addBox(tx, 0.195, tacZ - 0.06, tStep * 0.66, 0.008, 0.045, shadeColor(cTactile, 1.10), { skipBottom: true });
      mbT.addBox(tx, 0.195, tacZ + 0.06, tStep * 0.66, 0.008, 0.045, shadeColor(cTactile, 1.10), { skipBottom: true });
    }

    for (const s of [-1, 1]) {
      mbC.addBox(s * (padX * 0.5 - 0.07), 0.09, frontZ + swD * 0.5 - 0.05, 0.14, 0.18, swD - 0.10, shadeColor(cCurb, 0.90));
    }

    const gx = halfW - 1.0;
    mbI.addBox(gx, 0.181, curbZ - 0.24, 0.68, 0.014, 0.22, cIron, { skipBottom: true });
    for (let b = 0; b < 4; b++) {
      mbI.addBox(gx - 0.22 + b * 0.146, 0.191, curbZ - 0.24, 0.04, 0.010, 0.18, shadeColor(cIron, 1.18), { skipBottom: true });
    }

    const bolXs = [-halfW + 0.85, -(doorW * 0.5 + 0.92), doorW * 0.5 + 0.92, halfW - 0.85];
    const bolSegs = stories <= 3 ? 12 : 8;
    for (const bx of bolXs) {
      if (Math.abs(bx) < doorW * 0.5 + 0.55 || Math.abs(bx) > halfW - 0.35) continue;
      mbI.addLathe(bx, 0.18, curbZ - 0.38, [[0.095, 0.0], [0.072, 0.10], [0.068, 0.64], [0.084, 0.70], [0.025, 0.80]], bolSegs, cIron);
      mbK.addRing(bx, 0.26, curbZ - 0.38, 0.070, 0.086, 0.04, bolSegs, cBrass);
    }

    const pxOff = halfW - 0.95;
    if (pxOff > doorW * 0.5 + 1.2) {
      for (const s of [-1, 1]) {
        const px = s * pxOff, pz = frontZ + 0.50;
        mbK.addBox(px, 0.37, pz, 0.92, 0.38, 0.54, shadeColor(cCantera, 0.92));
        mbK.addBox(px, 0.57, pz, 0.98, 0.05, 0.60, shadeColor(cCantera, 1.04), { skipBottom: true });
        mbT.addBox(px, 0.58, pz, 0.80, 0.03, 0.42, shadeColor(cDark, 0.78), { skipBottom: true });
        mbF.addSphere(px - 0.16, 0.72, pz, 0.22, 0.19, 0.19, 4, 6, cFol);
        mbF.addSphere(px + 0.16, 0.75, pz + 0.02, 0.21, 0.21, 0.18, 4, 6, cFolAlt);
        if (rng() > 0.35) mbT.addSphere(px + s * 0.04, 0.82, pz - 0.05, 0.09, 0.08, 0.09, 4, 5, cBoug);
      }
    }
    mbK.addBox(0, 0.184, frontZ + 0.32, doorW + 0.68, 0.012, 0.60, shadeColor(cCantera, 1.02), { skipBottom: true });
  }

  // 2. PRIMARY BUILDING MASS (hollow ground-floor lobby behind entrance_main)
  {
    const mbS = gMass.addPrimitive(mStucco, "mass_stucco");
    const mbK = gMass.addPrimitive(mCantera, "mass_cantera");
    const mbT = gMass.addPrimitive(mTerra, "mass_terra");
    const mbI = gMass.addPrimitive(mIron, "mass_iron");
    const mbB = gMass.addPrimitive(mBrass, "mass_brass");

    const coreD = D - lobbyD;
    mbS.addBox(0, swY + groundH * 0.5, backZ + coreD * 0.5, W, groundH, coreD, cStucco);
    const wingW = (W - doorW) * 0.5, wingCz = frontZ - lobbyD * 0.5;
    for (const s of [-1, 1]) mbS.addBox(s * (doorW * 0.5 + wingW * 0.5), swY + groundH * 0.5, wingCz, wingW, groundH, lobbyD, cStucco);
    if (groundH - doorH > 0.05) {
      mbS.addBox(0, swY + doorH + (groundH - doorH) * 0.5, frontZ - 0.22, doorW + 0.04, groundH - doorH, 0.44, cStucco);
    }

    const zocH = 0.84;
    mbK.addBox(0, swY + zocH * 0.5, backZ - 0.03, W + 0.10, zocH, 0.08, shadeColor(cCantera, 0.86));
    for (const s of [-1, 1]) {
      mbK.addBox(s * (halfW + 0.03), swY + zocH * 0.5, 0, 0.08, zocH, D + 0.08, shadeColor(cCantera, 0.88));
      const wx = s * (doorW * 0.5 + wingW * 0.5);
      mbK.addBox(wx, swY + zocH * 0.5, frontZ + 0.03, wingW + 0.04, zocH, 0.08, shadeColor(cCantera, 0.90));
      mbK.addBox(wx, swY + zocH + 0.04, frontZ + 0.045, wingW + 0.06, 0.08, 0.12, shadeColor(cCantera, 1.04));
      mbK.addBox(s * (halfW + 0.045), swY + zocH + 0.04, 0, 0.12, 0.08, D + 0.14, shadeColor(cCantera, 1.02));
    }
    mbK.addBox(0, swY + zocH + 0.04, backZ - 0.045, W + 0.14, 0.08, 0.12, shadeColor(cCantera, 1.00));

    for (let fl = 0; fl < upperFloors; fl++) {
      const fy0 = swY + groundH + fl * upperFloorH;
      const tierCol = fl % 2 === 1 && style === "contemporaneo" ? cStuccoAlt : shadeColor(cStucco, 0.98 + (fl % 2) * 0.03);
      mbS.addBox(0, fy0 + upperFloorH * 0.5, 0, W, upperFloorH, D, tierCol);
      const beltCol = style === "corredor" && fl % 2 === 1 ? cTerra : shadeColor(cCantera, fl === 0 ? 1.03 : 0.96);
      mbK.addBox(0, fy0, 0, W + 0.18, 0.15, D + 0.18, beltCol);
    }

    const qCount = clamp(Math.round(wallH / 1.75), 4, 8), qStep = wallH / qCount;
    for (const s of [-1, 1]) {
      for (let q = 1; q < qCount; q++) {
        const qy = swY + (q + 0.5) * qStep, longX = q % 2 === 0;
        const qCol = shadeColor(cCantera, 0.93 + (q % 2) * 0.07);
        mbK.addBox(s * (halfW - (longX ? 0.18 : 0.10)), qy, frontZ + 0.035, longX ? 0.42 : 0.24, qStep * 0.70, 0.08, qCol);
        mbK.addBox(s * (halfW + 0.035), qy, frontZ - (longX ? 0.10 : 0.18), 0.08, qStep * 0.70, longX ? 0.24 : 0.42, qCol);
      }
      mbK.addBox(s * (halfW - 0.14), swY + wallH * 0.5, backZ - 0.035, 0.32, wallH, 0.08, shadeColor(cCantera, 0.92));
    }

    const bayW = (W - 1.1) / upperBays;
    for (let i = 1; i < upperBays; i++) {
      const px = -W * 0.5 + 0.55 + i * bayW;
      const finProj = style === "contemporaneo" || style === "modernista" ? 0.17 : 0.10;
      mbK.addBox(px, swY + groundH + (wallH - groundH) * 0.5, frontZ + finProj * 0.5, 0.19, wallH - groundH, finProj, style === "modernista" ? cAccent : shadeColor(cCantera, 0.98));
      mbK.addBox(px, swY + groundH + (wallH - groundH) * 0.5, backZ - 0.04, 0.17, wallH - groundH, 0.08, shadeColor(cCantera, 0.92));
    }

    if (style === "comercial") {
      mbT.addBox(0, swY + groundH - 0.14, frontZ + 0.16, W + 0.20, 0.40, 0.24, cAccent);
      mbB.addBox(0, swY + groundH - 0.35, frontZ + 0.25, W + 0.22, 0.05, 0.05, cBrass);
    } else if (style === "modernista") {
      for (const s of [-1, 1]) {
        const lx0 = s * (halfW - 0.62);
        for (let k = 0; k < 3; k++) {
          mbT.addBox(lx0 - s * k * 0.12, swY + groundH + (wallH - groundH) * 0.5, frontZ + 0.13, 0.04, wallH - groundH - 0.2, 0.16, shadeColor(cTerra, 0.90 + k * 0.05));
        }
      }
    } else if (style === "arbolada") {
      mbT.addBox(0, azoteaY - 0.18, frontZ + 0.17, W + 0.24, 0.24, 0.30, cTerra);
    }

    const spStep = (D - 1.8) / 2;
    for (const s of [-1, 1]) {
      for (let p = 0; p < 2; p++) {
        mbK.addBox(s * (halfW + 0.025), swY + groundH * 0.56, -D * 0.5 + 0.9 + (p + 0.5) * spStep, 0.05, groundH * 0.52, spStep * 0.62, shadeColor(cStuccoAlt, 0.92));
      }
      const dx = s * (halfW - 0.26), dz = backZ - 0.10;
      addCyl(mbI, [dx, 0.18, dz], [dx, azoteaY - 0.12, dz], 0.052, 0.052, 6, cIron);
      for (let k = 0; k < 3; k++) mbI.addBox(dx, 1.0 + ((azoteaY - 1.8) * k) / 2, backZ - 0.05, 0.13, 0.06, 0.10, shadeColor(cIron, 1.15));
    }

    mbK.addCorniceProfile(0, azoteaY - 0.28, 0, W, 0.24, [
      [0.0, 0.0], [0.10, 0.0], [0.12, 0.12], [0.22, 0.20], [0.24, 0.30], [0.0, 0.32],
    ], shadeColor(cCantera, 1.05), { wrapRect: [W, D], height: 0.32 });
    if (stories <= 3) {
      const nDent = clamp(Math.round(W / 0.62), 14, 28), dStep = (W - 0.4) / nDent;
      for (let i = 0; i < nDent; i++) {
        mbK.addBox(-W * 0.5 + 0.2 + (i + 0.5) * dStep, azoteaY - 0.34, frontZ + 0.07, dStep * 0.52, 0.12, 0.14, shadeColor(cCantera, 1.02), { skipBottom: true });
      }
    }
  }

  // 3. STREET FACADE WINDOWS, BALCONIES, SIDE & REAR WINDOWS
  {
    const mbW = gWins.addPrimitive(mCantera, "win_stone");
    const mbI = gWins.addPrimitive(mIron, "win_iron");
    const mbG = gWins.addPrimitive(mGlass, "win_glass");
    const mbT = gWins.addPrimitive(mTerra, "win_terra");
    const mbF = gWins.addPrimitive(mFol, "win_fol");
    const mbE = gWins.addPrimitive(mEmit, "win_emit");
    const common = { cStone: cCantera, cIron, cGlass, cTerra, cFol, cEmit, rng, balBars, rejaBars, compact: compactWin };

    const flankW = halfW - doorW * 0.5 - 0.55, flankBays = flankW >= 5.2 ? 2 : 1;
    const gfWinH = style === "comercial" ? groundH - 1.15 : Math.min(2.12, groundH - 1.40);
    const gfY0 = style === "comercial" ? swY + 0.42 : swY + 0.96;
    for (const s of [-1, 1]) {
      const startX = s * (doorW * 0.5 + 0.36), step = flankW / flankBays;
      for (let b = 0; b < flankBays; b++) {
        addWindow(mbW, mbI, mbG, mbT, mbF, mbE, startX + s * (b + 0.5) * step, gfY0, frontZ, clamp(step * 0.72, 1.25, 2.55), gfWinH, "+Z", {
          ...common, hasBalcony: false, hasShutters: false, hasPlanter: false, hasReja: style !== "comercial", warmLit: rng() > 0.35,
        });
      }
    }

    const bayW = (W - 1.1) / upperBays;
    for (let fl = 0; fl < upperFloors; fl++) {
      const fy0 = swY + groundH + fl * upperFloorH;
      const winH = clamp(upperFloorH * 0.64, 1.60, 1.98);
      const winY = fy0 + Math.max(stories === 2 ? 0.56 : 0.42, (upperFloorH - winH) * 0.48);
      for (let b = 0; b < upperBays; b++) {
        const cx = -W * 0.5 + 0.55 + (b + 0.5) * bayW, ww = clamp(bayW * 0.58, 1.20, 1.96);
        const balMode = stories <= 2 ? true
          : stories <= 3 ? ((fl + b) % 2 === 0 || b === Math.floor(upperBays / 2))
          : stories <= 4 ? ((fl + b) % 2 === 0)
          : ((fl % 2 === 0) && ((b + fl) % 2 === 0));
        addWindow(mbW, mbI, mbG, mbT, mbF, mbE, cx, winY, frontZ, ww, winH, "+Z", {
          ...common, hasBalcony: balMode, balDepth: clamp(swD * 0.36, 0.52, 0.70), ornateRail: balMode && stories <= 3,
          hasShutters: !balMode && stories <= 4 && rng() > 0.45,
          hasPlanter: balMode && (b % 2 === fl % 2) && (stories <= 4 || fl === 0),
          hasReja: false, warmLit: rng() > 0.50,
        });
      }
    }

    const sStep = (D - 2.6) / Math.max(1, sideWinCols);
    for (const s of [-1, 1]) {
      const dir = s > 0 ? "+X" : "-X";
      for (let fl = 0; fl < upperFloors; fl++) {
        if (stories >= 5 && fl % 2 === 1) continue;
        const fy0 = swY + groundH + fl * upperFloorH, winH = clamp(upperFloorH * 0.54, 1.38, 1.66);
        for (let c = 0; c < sideWinCols; c++) {
          addWindow(mbW, mbI, mbG, mbT, mbF, mbE, s * halfW, fy0 + 0.70, -D * 0.5 + 1.3 + (c + 0.5) * sStep, 1.16, winH, dir, {
            ...common, compact: true, hasBalcony: false, hasShutters: false, hasPlanter: false, hasReja: fl === 0 && stories <= 3, warmLit: rng() > 0.65,
          });
        }
      }
    }

    const rStep = (W - 2.4) / Math.max(1, rearWinCols);
    for (let fl = 0; fl < upperFloors; fl++) {
      if (stories >= 5 && fl % 2 === 1) continue;
      const fy0 = swY + groundH + fl * upperFloorH, winH = clamp(upperFloorH * 0.52, 1.34, 1.62);
      for (let c = 0; c < rearWinCols; c++) {
        addWindow(mbW, mbI, mbG, mbT, mbF, mbE, -W * 0.5 + 1.2 + (c + 0.5) * rStep, fy0 + 0.72, backZ, 1.18, winH, "-Z", {
          ...common, compact: true, hasBalcony: false, hasShutters: false, hasPlanter: false, hasReja: fl === 0 && stories <= 4, warmLit: rng() > 0.65,
        });
      }
    }
  }

  // 4. ENTRANCE_MAIN (OPEN walkable +Z doorway + deeply recessed warm lobby)
  {
    const mbK = gEnt.addPrimitive(mCantera, "ent_cantera");
    const mbL = gEnt.addPrimitive(mConcrete, "ent_lobby_floor");
    const mbS = gEnt.addPrimitive(mStucco, "ent_lobby_wall");
    const mbD = gEnt.addPrimitive(mWood, "ent_wood_door");
    const mbI = gEnt.addPrimitive(mIron, "ent_iron");
    const mbB = gEnt.addPrimitive(mBrass, "ent_brass");
    const mbG = gEnt.addPrimitive(mGlass, "ent_glass");
    const mbE = gEnt.addPrimitive(mEmit, "ent_emit");
    const mbT = gEnt.addPrimitive(mTerra, "ent_terra");
    const mbF = gEnt.addPrimitive(mFol, "ent_fol");

    const openTopY = swY + doorH, zBack = frontZ - lobbyD, zMid = frontZ - lobbyD * 0.5;
    mbK.addBox(0, 0.188, frontZ - 0.10, doorW + 0.24, 0.018, 0.52, shadeColor(cCantera, 1.02));
    const tw = doorW / 3, td = (lobbyD - 0.18) / 3;
    for (let ix = 0; ix < 3; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        mbL.addBox(-doorW * 0.5 + (ix + 0.5) * tw, 0.19, zBack + 0.09 + (iz + 0.5) * td, tw - 0.012, 0.02, td - 0.012, (ix + iz) % 2 === 0 ? cLobbyFloor : shadeColor(cLobbyFloor, 0.80), { skipBottom: true });
      }
    }

    for (const s of [-1, 1]) {
      mbS.addBox(s * (doorW * 0.5 + 0.06), swY + doorH * 0.5, zMid, 0.12, doorH, lobbyD, cLobbyWall);
      mbK.addBox(s * (doorW * 0.5 - 0.01), swY + 0.52, zMid, 0.04, 0.96, lobbyD - 0.12, shadeColor(cCantera, 0.90));
    }

    mbS.addBox(0, swY + doorH * 0.5, zBack + 0.06, doorW + 0.16, doorH, 0.12, shadeColor(cLobbyWall, 0.94));
    const idW = Math.min(1.66, doorW * 0.64), idH = Math.min(2.38, doorH - 0.45);
    mbD.addBox(0, swY + 0.02 + idH * 0.5, zBack + 0.14, idW + 0.14, idH + 0.08, 0.07, shadeColor(cWood, 0.88));
    for (const s of [-1, 1]) {
      mbG.addBox(s * idW * 0.23, swY + 0.02 + idH * 0.62, zBack + 0.18, idW * 0.34, idH * 0.52, 0.03, shadeColor(cGlass, 1.15));
      mbB.addBox(s * 0.08, swY + 1.08, zBack + 0.20, 0.03, 0.36, 0.04, cBrass);
    }
    const mbx = doorW * 0.5 - 0.04;
    mbI.addBox(mbx, swY + 1.48, frontZ - lobbyD * 0.56, 0.05, 0.54, 0.68, cIron);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        mbB.addBox(mbx - 0.02, swY + 1.36 + r * 0.22, frontZ - lobbyD * 0.56 - 0.20 + c * 0.20, 0.02, 0.16, 0.15, shadeColor(cBrass, 0.94 + (r + c) * 0.04));
      }
    }

    mbS.addBox(0, openTopY + 0.05, zMid, doorW + 0.16, 0.10, lobbyD, shadeColor(cLobbyWall, 0.96));
    for (const lz of [frontZ - lobbyD * 0.32, frontZ - lobbyD * 0.72]) {
      mbI.addCylinder(0, openTopY - 0.04, lz, 0.18, 0.18, 0.05, 8, cIron);
      mbE.addCylinder(0, openTopY - 0.055, lz, 0.13, 0.13, 0.025, 8, cEmit);
    }

    for (const s of [-1, 1]) {
      const ux = s * (doorW * 0.5 - 0.28), uz = zBack + 0.42;
      mbT.addLathe(ux, 0.20, uz, [[0.11, 0], [0.16, 0.20], [0.18, 0.38], [0.16, 0.50]], 8, cTerra);
      mbF.addSphere(ux, 0.88, uz, 0.18, 0.24, 0.18, 4, 6, cFol);
    }

    const leafW = Math.min(1.04, lobbyD * 0.38), leafH = Math.min(2.74, doorH - 0.38);
    for (const s of [-1, 1]) {
      const lx = s * (doorW * 0.5 - 0.08), lz = frontZ - 0.28 - leafW * 0.5;
      mbD.addBox(lx, swY + 0.02 + leafH * 0.5, lz, 0.06, leafH, leafW, cWood);
      mbB.addBox(lx - s * 0.04, swY + 1.06, lz + leafW * 0.28, 0.03, 0.22, 0.04, cBrass);
      mbD.addBox(lx - s * 0.03, swY + leafH * 0.50, lz, 0.025, leafH * 0.72, leafW * 0.68, shadeColor(cWood, 0.82));
    }

    for (const s of [-1, 1]) {
      const px = s * (doorW * 0.5 + 0.19);
      mbK.addBox(px, swY + 0.22, frontZ + 0.14, 0.42, 0.44, 0.40, shadeColor(cCantera, 0.90));
      mbK.addCylinder(px, swY + 0.44, frontZ + 0.16, 0.16, 0.14, doorH - 0.64, 8, cCantera, { flutes: 4, fluteDepth: 0.08 });
      mbK.addBox(px, openTopY - 0.10, frontZ + 0.14, 0.46, 0.20, 0.44, shadeColor(cCantera, 1.05));
    }

    const trH = Math.max(0.22, Math.min(0.32, groundH - doorH));
    mbK.addBox(0, openTopY + trH * 0.5, frontZ + 0.16, doorW + 0.84, trH, 0.46, shadeColor(cCantera, 1.04));
    mbG.addBox(0, openTopY + 0.06, frontZ + 0.36, doorW - 0.12, 0.12, 0.04, shadeColor(cGlass, 1.2));
    for (let m = 0; m < 5; m++) mbI.addBox(-doorW * 0.40 + (doorW * 0.80 * m) / 4, openTopY + 0.06, frontZ + 0.38, 0.03, 0.14, 0.03, cIron);

    const canD = Math.min(0.92, swD * 0.52), canY = openTopY + Math.min(trH - 0.02, 0.24);
    mbI.addBox(0, canY, frontZ + canD * 0.5 + 0.06, doorW + 1.04, 0.09, canD, cIron);
    mbB.addBox(0, canY + 0.05, frontZ + canD + 0.04, doorW + 1.08, 0.032, 0.04, cBrass);
    for (const s of [-1, 1]) {
      const bx = s * (doorW * 0.5 + 0.40);
      mbI.addTube([[bx, canY - 0.64, frontZ + 0.06], [bx, canY - 0.24, frontZ + canD * 0.54], [bx, canY - 0.02, frontZ + canD * 0.84]], 0.026, 5, cIron);
      const lx = s * (doorW * 0.5 + 0.56), ly = swY + 2.38;
      mbI.addBox(lx, ly, frontZ + 0.04, 0.12, 0.24, 0.08, cIron);
      mbI.addTube([[lx, ly, frontZ + 0.06], [lx, ly + 0.05, frontZ + 0.26], [lx, ly - 0.04, frontZ + 0.34]], 0.018, 5, cIron);
      mbE.addSphere(lx, ly - 0.12, frontZ + 0.34, 0.09, 0.12, 0.09, 4, 6, cEmit);
      mbI.addLathe(lx, ly - 0.02, frontZ + 0.34, [[0.11, 0.0], [0.02, 0.12]], 6, cIron);
    }
    mbB.addBox(doorW * 0.5 + 0.56, swY + 1.82, frontZ + 0.04, 0.28, 0.16, 0.03, cBrass);
    mbI.addBox(doorW * 0.5 + 0.56, swY + 1.82, frontZ + 0.058, 0.20, 0.035, 0.015, cIron);
  }

  // 5. AZOTEA ROOF PARAPET, TINACO, SOLAR WATER HEATER & EQUIPMENT
  {
    const mbT = gRoof.addPrimitive(mTerra, "roof_azotea_terra");
    const mbK = gRoof.addPrimitive(mCantera, "roof_parapet_cantera");
    const mbI = gRoof.addPrimitive(mIron, "roof_iron");
    const mbM = gRoof.addPrimitive(mMetal, "roof_metal");
    const mbB = gRoof.addPrimitive(mBrass, "roof_brass");
    const mbS = gRoof.addPrimitive(mStucco, "roof_stucco");
    const mbE = gRoof.addPrimitive(mEmit, "roof_emit");
    const mbF = gRoof.addPrimitive(mFol, "roof_fol");

    const pThick = 0.28, capH = 0.09, bodyH = parapetH - capH;
    mbT.addBox(0, azoteaY - 0.08, 0, W - 0.12, 0.16, D - 0.12, cAzotea);
    mbS.addBox(0, azoteaY + bodyH * 0.5, frontZ - pThick * 0.5, W, bodyH, pThick, cStucco);
    mbS.addBox(0, azoteaY + bodyH * 0.5, backZ + pThick * 0.5, W, bodyH, pThick, cStucco);
    mbS.addBox(-halfW + pThick * 0.5, azoteaY + bodyH * 0.5, 0, pThick, bodyH, D - pThick * 2, cStucco);
    mbS.addBox(halfW - pThick * 0.5, azoteaY + bodyH * 0.5, 0, pThick, bodyH, D - pThick * 2, cStucco);
    mbK.addBox(0, H - capH * 0.5, frontZ - pThick * 0.5, W + 0.12, capH, pThick + 0.10, shadeColor(cCantera, 1.04));
    mbK.addBox(0, H - capH * 0.5, backZ + pThick * 0.5, W + 0.12, capH, pThick + 0.10, shadeColor(cCantera, 1.02));
    mbK.addBox(-halfW + pThick * 0.5, H - capH * 0.5, 0, pThick + 0.10, capH, D - pThick * 1.4, shadeColor(cCantera, 1.02));
    mbK.addBox(halfW - pThick * 0.5, H - capH * 0.5, 0, pThick + 0.10, capH, D - pThick * 1.4, shadeColor(cCantera, 1.02));

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) mbK.addBox(sx * (halfW - 0.22), azoteaY + parapetH * 0.5 + 0.04, sz * (halfD - 0.22), 0.42, parapetH + 0.08, 0.42, shadeColor(cCantera, 1.06));
      mbI.addBox(sx * (halfW + 0.06), azoteaY + 0.12, -D * 0.22, 0.20, 0.10, 0.14, cIron);
      mbI.addBox(sx * (halfW + 0.06), azoteaY + 0.12, D * 0.22, 0.20, 0.10, 0.14, cIron);
    }
    for (let k = 0; k < 4; k++) {
      const pz = -D * 0.24 + k * 1.4;
      if (Math.abs(pz) < halfD - 0.8) mbK.addBox(0, azoteaY + 0.025, pz, 0.52, 0.05, 0.52, shadeColor(cConcrete, 0.94 + (k % 2) * 0.06), { skipBottom: true });
    }

    const bhH = stories === 2 ? 0.98 : clamp(H * 0.10, 1.25, 1.85), bhX = -halfW * 0.42, bhZ = -halfD * 0.34;
    mbS.addBox(bhX, azoteaY + bhH * 0.5, bhZ, 2.20, bhH, 2.30, shadeColor(cStucco, 0.95));
    mbK.addBox(bhX, azoteaY + bhH + 0.06, bhZ, 2.42, 0.12, 2.52, shadeColor(cCantera, 1.02));
    mbI.addBox(bhX + 1.12, azoteaY + Math.min(0.84, bhH * 0.5), bhZ, 0.08, Math.min(1.52, bhH - 0.14), 0.76, cIron);
    mbE.addBox(bhX + 1.17, azoteaY + bhH * 0.76, bhZ + 0.46, 0.06, 0.12, 0.08, cEmit);

    // Ribbed Tinaco tank on raised steel frame pedestal (warm dark graphite or beige-sand)
    const tkX = halfW * 0.40, tkZ = -halfD * 0.36, pedH = stories === 2 ? 0.68 : 1.05, tkH = stories === 2 ? 1.20 : 1.38, pH = 0.60;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) mbI.addBox(tkX + sx * pH, azoteaY + pedH * 0.5, tkZ + sz * pH, 0.09, pedH, 0.09, cIron);
    }
    addCyl(mbI, [tkX - pH, azoteaY + 0.12, tkZ + pH], [tkX + pH, azoteaY + pedH - 0.08, tkZ + pH], 0.024, 0.024, 5, cIron, false);
    addCyl(mbI, [tkX + pH, azoteaY + 0.12, tkZ + pH], [tkX - pH, azoteaY + pedH - 0.08, tkZ + pH], 0.024, 0.024, 5, cIron, false);
    mbK.addBox(tkX, azoteaY + pedH + 0.05, tkZ, 1.44, 0.10, 1.44, shadeColor(cConcrete, 0.90));
    const ty0 = azoteaY + pedH + 0.10;
    mbM.addLathe(tkX, ty0, tkZ, [
      [0.52, 0.0], [0.58, 0.06], [0.58, tkH * 0.25], [0.61, tkH * 0.30], [0.57, tkH * 0.35],
      [0.57, tkH * 0.58], [0.61, tkH * 0.63], [0.56, tkH * 0.80], [0.44, tkH * 0.92],
      [0.24, tkH], [0.04, tkH + 0.07],
    ], stories <= 3 ? 16 : 10, cTank);
    mbB.addTube([[tkX - 0.58, ty0 + 0.16, tkZ], [tkX - 0.88, ty0 + 0.16, tkZ], [tkX - 0.88, azoteaY + 0.08, tkZ]], 0.032, 5, cBrass);

    // Solar Water Heater (warm dark-bronze evacuated tubes + champagne insulated cylinder)
    const shX = clamp(halfW * 0.36 - 2.2, -halfW + 1.8, halfW - 2.2), shZ = halfD * 0.24;
    const rackW = 1.88, lowY = azoteaY + 0.22, highY = azoteaY + (stories === 2 ? 1.15 : 1.32);
    for (const sx of [-1, 1]) {
      const fx = shX + sx * (rackW * 0.46);
      addCyl(mbI, [fx, azoteaY, shZ + 0.72], [fx, highY, shZ - 0.60], 0.026, 0.026, 5, cIron, false);
      addCyl(mbI, [fx, azoteaY, shZ - 0.60], [fx, highY, shZ - 0.60], 0.026, 0.026, 5, cIron, false);
    }
    mbM.addBox(shX, lowY, shZ + 0.72, rackW, 0.10, 0.12, shadeColor(cDark, 0.88));
    addCyl(mbM, [shX - rackW * 0.52, highY + 0.18, shZ - 0.60], [shX + rackW * 0.52, highY + 0.18, shZ - 0.60], 0.23, 0.23, stories <= 3 ? 14 : 10, cSolarTank);
    const nTubes = stories <= 3 ? 12 : 8;
    const tubeSegs = stories <= 3 ? 8 : 5;
    for (let i = 0; i < nTubes; i++) {
      const tx = shX - rackW * 0.44 + (rackW * 0.88 * i) / (nTubes - 1);
      addCyl(mbM, [tx, lowY + 0.04, shZ + 0.70], [tx, highY + 0.04, shZ - 0.50], 0.036, 0.036, tubeSegs, cSolarTube, false);
    }
    mbB.addTube([[shX + rackW * 0.52, highY + 0.18, shZ - 0.60], [shX + rackW * 0.62, highY + 0.18, shZ - 0.60], [shX + rackW * 0.62, azoteaY + 0.06, shZ - 0.60]], 0.024, 5, cBrass);

    // Traditional Mexican rooftop concrete lavadero (wash basin) on 2F/3F blocks
    if (stories <= 3) {
      const lvX = bhX + 2.05, lvZ = bhZ + 0.25;
      mbK.addBox(lvX - 0.28, azoteaY + 0.34, lvZ, 0.14, 0.68, 0.48, shadeColor(cConcrete, 0.86), { skipBottom: true });
      mbK.addBox(lvX + 0.28, azoteaY + 0.34, lvZ, 0.14, 0.68, 0.48, shadeColor(cConcrete, 0.86), { skipBottom: true });
      mbK.addBox(lvX, azoteaY + 0.72, lvZ, 0.92, 0.14, 0.62, shadeColor(cConcrete, 0.96));
      for (let r = 0; r < 6; r++) mbK.addBox(lvX - 0.20, azoteaY + 0.81, lvZ - 0.20 + r * 0.08, 0.36, 0.03, 0.035, shadeColor(cConcrete, 1.06), { skipBottom: true });
      mbB.addTube([[lvX + 0.32, azoteaY + 0.78, lvZ - 0.24], [lvX + 0.32, azoteaY + 1.02, lvZ - 0.24], [lvX + 0.18, azoteaY + 1.02, lvZ - 0.10]], 0.018, 6, cBrass);
    }

    // AC condenser unit with proper vertical XY fan shroud ring facing +Z
    const ax = -halfW * 0.42, az = halfD * 0.34;
    mbK.addBox(ax, azoteaY + 0.05, az, 0.94, 0.10, 0.52, shadeColor(cConcrete, 0.86), { skipBottom: true });
    mbM.addBox(ax, azoteaY + 0.44, az, 0.86, 0.68, 0.44, shadeColor(cSolarTank, 0.94));
    const fcx = ax - 0.16, fcy = azoteaY + 0.44, fcz = az + 0.228, fR = 0.20;
    for (let s = 0; s < 8; s++) {
      const a0 = (Math.PI * 2 * s) / 8, a1 = (Math.PI * 2 * (s + 1)) / 8;
      addCyl(mbI, [fcx + Math.cos(a0) * fR, fcy + Math.sin(a0) * fR, fcz], [fcx + Math.cos(a1) * fR, fcy + Math.sin(a1) * fR, fcz], 0.020, 0.020, 5, cIron, false);
    }
    addCyl(mbI, [fcx, fcy, fcz - 0.02], [fcx, fcy, fcz + 0.02], 0.042, 0.042, 6, shadeColor(cIron, 1.1));
    for (let g = 0; g < 3; g++) mbI.addBox(fcx, azoteaY + 0.32 + g * 0.12, az + 0.236, 0.38, 0.018, 0.016, shadeColor(cIron, 1.12));
    mbB.addBox(ax + 0.30, azoteaY + 0.44, az + 0.225, 0.16, 0.48, 0.03, shadeColor(cBrass, 0.86));

    // Clothesline rack (tendedero), terracotta vent stack, and 2 roof planters
    const tdX = -halfW * 0.08, tdZ = halfD * 0.42;
    for (const sx of [-0.72, 0.72]) {
      mbI.addCylinder(tdX + sx, azoteaY, tdZ, 0.025, 0.025, 1.02, 5, cIron);
      mbI.addBox(tdX + sx, azoteaY + 1.00, tdZ, 0.045, 0.038, 0.66, cIron);
    }
    for (const sz of [-0.24, 0.24]) addCyl(mbI, [tdX - 0.72, azoteaY + 1.00, tdZ + sz], [tdX + 0.72, azoteaY + 1.00, tdZ + sz], 0.010, 0.010, 5, shadeColor(cBrass, 0.90), false);
    mbT.addCylinder(bhX - 1.32, azoteaY, bhZ + 0.42, 0.062, 0.062, 0.60, 6, cTerra);
    mbI.addLathe(bhX - 1.32, azoteaY + 0.60, bhZ + 0.42, [[0.10, 0.0], [0.02, 0.10]], 6, cIron);
    for (let p = 0; p < 2; p++) {
      const px = halfW - 0.85 - p * 0.85, pz = frontZ - 0.85;
      mbT.addLathe(px, azoteaY, pz, [[0.14, 0], [0.22, 0.30], [0.24, 0.40]], 8, cTerra);
      mbF.addSphere(px, azoteaY + 0.56, pz, 0.24, 0.22, 0.24, 4, 6, p === 0 ? cFol : cFolAlt);
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gBanq.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWins.index, isRoot: true });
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
    dimensionsM: SHARD.dimensionsM, uiAccentHex: warmHex(SHARD.uiAccentHex),
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(3)), heightM: Number(doorH.toFixed(3)), position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { glbPath, stats } = build();
  console.log("Built " + SHARD.id + " -> " + path.basename(glbPath) + " | " + stats.triangles + " tris | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " maxY=" + stats.bboxMax[1]);
}
