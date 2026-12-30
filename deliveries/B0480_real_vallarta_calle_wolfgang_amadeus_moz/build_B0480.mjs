#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) builder for B0480 — Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #480
 * Wave 10 block | License: MIT | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"B0480","wave":10,"category":"block","title":"Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #480","lat":20.672145,"lon":-103.428339,"catedralOffsetM":[-8404.4,0,506.5],"yawDeg":103.1,"streetFrontAzimuthDeg":103.1,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":17.3,"heightY":7.6,"depthZ":11.3},"uiAccentHex":"#FF6B00","paletteHexes":["#515542","#E8DDD0","#C88A5A","#D9C3A8","#5B4A3F"],"requiredParts":["banqueta_016m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"glbFile":"B0480_real_vallarta_calle_wolfgang_amadeus_moz.glb"};

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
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

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(r * 0.35 + g * 0.45 + b * 0.2);
    r = clamp(lum + 16, 48, 224);
    g = clamp(lum + 4, 42, 206);
    b = clamp(lum - 16, 28, 176);
  }
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function countGroupTris(scene, group) {
  let n = 0;
  for (const p of scene.meshGroups[group.index].primitives) n += p.triangleCount;
  return n;
}

function addMoldedBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts) {
  if (sx < 0.01 || sy < 0.01 || sz < 0.01) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addWindowUnit(mGlass, mWarm, mCantera, mIron, mWood, cx, cy, cz, w, h, side, opts = {}) {
  // side: "+Z", "-Z", "+X", "-X"
  const rotY = side === "+Z" ? 0 : side === "-Z" ? Math.PI : side === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const nx = Math.sin(rotY);
  const nz = Math.cos(rotY);
  const tx = Math.cos(rotY);
  const tz = -Math.sin(rotY);
  const place = (lx, ly, lz) => [cx + tx * lx + nx * lz, cy + ly, cz + tz * lx + nz * lz];
  const o = { yaw: rotY, aoStrength: 0.32 };

  const cSill = opts.cSill;
  const cGlass = opts.cGlass;
  const cGlow = opts.cGlow;
  const cIron = opts.cIron;
  const cWood = opts.cWood;
  const frameT = 0.09;
  const depth = opts.recess ?? 0.22;

  // Molded sill & projecting lintel hood
  let p = place(0, -h * 0.5 - 0.06, depth * 0.55);
  addMoldedBox(mCantera, p[0], p[1], p[2], w + 0.30, 0.12, depth + 0.16, shadeColor(cSill, 1.03), o);
  p = place(0, -h * 0.5 - 0.14, depth * 0.35);
  addMoldedBox(mCantera, p[0], p[1], p[2], w + 0.20, 0.06, depth + 0.08, shadeColor(cSill, 0.88), o);
  p = place(0, h * 0.5 + 0.08, depth * 0.55);
  addMoldedBox(mCantera, p[0], p[1], p[2], w + 0.32, 0.16, depth + 0.18, shadeColor(cSill, 1.04), o);
  p = place(0, h * 0.5 + 0.19, depth * 0.65);
  addMoldedBox(mCantera, p[0], p[1], p[2], w + 0.40, 0.08, depth + 0.24, shadeColor(cSill, 0.96), o);

  // Side jambs
  for (const sgn of [-1, 1]) {
    p = place(sgn * (w * 0.5 + 0.07), 0, depth * 0.35);
    addMoldedBox(mCantera, p[0], p[1], p[2], 0.14, h + 0.04, depth + 0.08, shadeColor(cSill, 0.95), o);
  }

  // Recessed glass & interior warm glow strip
  p = place(0, 0, -0.02);
  addMoldedBox(mGlass, p[0], p[1], p[2], w - 0.06, h - 0.06, 0.06, cGlass, o);
  if (opts.lit) {
    p = place(0, -h * 0.05, 0.005);
    addMoldedBox(mWarm, p[0], p[1], p[2], (w - 0.24) * 0.72, (h - 0.28) * 0.66, 0.025, cGlow, o);
  }

  // Frame rails + center mullion + transom
  const nCols = w >= 1.7 ? 3 : 2;
  for (const sgn of [-1, 1]) {
    p = place(0, sgn * (h * 0.5 - frameT * 0.5), 0.05);
    addMoldedBox(mIron, p[0], p[1], p[2], w, frameT, 0.08, cIron, o);
    p = place(sgn * (w * 0.5 - frameT * 0.5), 0, 0.05);
    addMoldedBox(mIron, p[0], p[1], p[2], frameT, h, 0.08, cIron, o);
  }
  for (let i = 1; i < nCols; i++) {
    const lx = -w * 0.5 + (w * i) / nCols;
    p = place(lx, 0, 0.06);
    addMoldedBox(mIron, p[0], p[1], p[2], 0.045, h - frameT * 2, 0.06, shadeColor(cIron, 1.08), o);
  }
  p = place(0, h * 0.18, 0.06);
  addMoldedBox(mIron, p[0], p[1], p[2], w - frameT * 2, 0.045, 0.06, shadeColor(cIron, 1.08), o);

  // Optional louvered parota timber shutters
  if (opts.shutters) {
    const shW = clamp(w * 0.26, 0.26, 0.44);
    for (const sgn of [-1, 1]) {
      const sx0 = sgn * (w * 0.5 + 0.15 + shW * 0.5);
      p = place(sx0, 0, depth * 0.58);
      addMoldedBox(mWood, p[0], p[1], p[2], shW, h - 0.04, 0.045, shadeColor(cWood, 0.94), o);
      for (let k = -2; k <= 2; k++) {
        p = place(sx0, k * (h * 0.16), depth * 0.62);
        addMoldedBox(mWood, p[0], p[1], p[2], shW - 0.07, 0.045, 0.03, shadeColor(cWood, 1.08), o);
      }
    }
  }

  // Optional wrought-iron balcony or Juliet guardrail
  if (opts.balcony) {
    const bd = opts.balconyDepth ?? 0.68;
    const bw = w + 0.52;
    const railH = 0.94;
    // Slab + drip lip + carved corbels
    p = place(0, -h * 0.5 - 0.12, bd * 0.5 + 0.08);
    addMoldedBox(mCantera, p[0], p[1], p[2], bw, 0.14, bd, shadeColor(cSill, 0.97), o);
    p = place(0, -h * 0.5 - 0.21, bd * 0.42 + 0.08);
    addMoldedBox(mCantera, p[0], p[1], p[2], bw - 0.12, 0.07, bd - 0.10, shadeColor(cSill, 0.85), o);
    for (const sgn of [-0.36, 0.36]) {
      p = place(sgn * bw, -h * 0.5 - 0.34, bd * 0.38 + 0.04);
      addMoldedBox(mCantera, p[0], p[1], p[2], 0.16, 0.22, bd * 0.68, shadeColor(cSill, 0.90), o);
    }
    // Top & bottom iron rails + vertical balusters
    const zRail = bd + 0.04;
    p = place(0, -h * 0.5 + railH, zRail);
    addMoldedBox(mIron, p[0], p[1], p[2], bw - 0.06, 0.055, 0.055, cIron, o);
    p = place(0, -h * 0.5 + 0.08, zRail);
    addMoldedBox(mIron, p[0], p[1], p[2], bw - 0.06, 0.04, 0.04, cIron, o);
    for (const sgn of [-1, 1]) {
      p = place(sgn * (bw * 0.5 - 0.04), -h * 0.5 + railH, bd * 0.5 + 0.06);
      addMoldedBox(mIron, p[0], p[1], p[2], 0.05, 0.055, bd, cIron, o);
      p = place(sgn * (bw * 0.5 - 0.04), -h * 0.5 + 0.08, bd * 0.5 + 0.06);
      addMoldedBox(mIron, p[0], p[1], p[2], 0.04, 0.04, bd, cIron, o);
    }
    const nBars = Math.max(6, Math.round(bw / 0.18));
    for (let b = 0; b <= nBars; b++) {
      const lx = -bw * 0.5 + 0.05 + ((bw - 0.10) * b) / nBars;
      p = place(lx, -h * 0.5 + railH * 0.5, zRail);
      addMoldedBox(mIron, p[0], p[1], p[2], 0.03, railH - 0.04, 0.03, shadeColor(cIron, 1.05), o);
    }
    for (const sgn of [-1, 1]) {
      for (let s = 1; s <= 2; s++) {
        p = place(sgn * (bw * 0.5 - 0.04), -h * 0.5 + railH * 0.5, (bd * s) / 3 + 0.04);
        addMoldedBox(mIron, p[0], p[1], p[2], 0.03, railH - 0.04, 0.03, cIron, o);
      }
    }
  }
}

export function build() {
  const rng = makeRng(hashStr(SHARD.id + ":" + SHARD.title));
  const W = SHARD.dimensionsM.widthX;
  const H = SHARD.dimensionsM.heightY;
  const D = SHARD.dimensionsM.depthZ;
  const isCommercial = /Comercial|Avenida|Calzada/i.test(SHARD.title) || SHARD.paletteHexes[1] === "#EFE8DC";
  const floors = H >= 10.0 ? 3 : 2;
  const styleIdx = hashStr(SHARD.id) % 4; // 0:Modernista, 1:Cantera Colonial, 2:Comercial, 3:Terracotta Patio

  // Footprints strictly inside <= 1.18x dimensionsM
  const curbH = 0.16;
  const sidewalkDepth = clamp(D * 0.22, 1.08, 2.35);
  const zBack = -D * 0.5;
  const zFront = D * 0.5 - sidewalkDepth * 0.52;
  const curbFrontZ = D * 0.5 + sidewalkDepth * 0.48;
  const bldgD = zFront - zBack;
  const bldgW = W * 0.985;
  const curbPadX = Math.min(0.45, W * 0.045);
  const curbW = bldgW + curbPadX * 2;
  const curbCenterZ = (zBack + curbFrontZ) * 0.5;
  const curbDepth = curbFrontZ - zBack;

  const f0H = floors === 3 ? clamp(H * 0.36, 3.65, 4.15) : clamp(H * 0.51, 3.68, 4.2);
  const upperTotal = Math.max(2.9, H - curbH - f0H);
  const upperFloorH = upperTotal / (floors - 1);
  const roofY = curbH + f0H + upperTotal;
  const maxAzoteaTop = H * 1.175;
  const parapetH = clamp(0.62 + rng() * 0.12, 0.58, Math.min(0.78, maxAzoteaTop - roofY - 0.5));

  // Sanitized warm Zero-Blue OLED palette
  const rawPal = (SHARD.paletteHexes || []).map((h) => sanitizeWarmHex(h));
  const cWall = hexToLinear(rawPal[0] || "#C2B19C");
  const cCantera = hexToLinear(sanitizeWarmHex(rawPal[1] || "#E8DDD0"));
  const cTerracotta = hexToLinear(sanitizeWarmHex(rawPal[2] || "#C26D43"));
  const cTrim = hexToLinear(sanitizeWarmHex(rawPal[3] || "#D4BC9C"));
  const cDark = hexToLinear(sanitizeWarmHex(rawPal[4] || "#4E4138"));
  const cConcrete = hexToLinear("#9D9385");
  const cCurbEdge = hexToLinear("#B6AA99");
  const cTactile = hexToLinear("#C98C32");
  const cBasalt = hexToLinear("#46403A");
  const cGlass = hexToLinear("#3B3126");
  const cGlow = hexToLinear("#F2A84B");
  const cWood = hexToLinear("#6F462A");
  const cIron = hexToLinear("#2C2622");
  const cBrass = hexToLinear("#C59746");
  const cTinaco = hexToLinear(styleIdx % 2 === 0 ? "#3A332D" : "#B89872");
  const cRoof = hexToLinear("#9E5438");
  const cFoliage = hexToLinear("#316849");
  const cHvac = hexToLinear("#8B8175");
  const cSolar = hexToLinear("#4A4035");

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  const matWall = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.9, metallicFactor: 0.0 });
  const matCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.0 });
  const matTerracotta = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const matConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matBasalt = scene.addMaterial("Basalt_Plinth", { roughnessFactor: 0.86, metallicFactor: 0.04 });
  const matWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.72, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.82 });
  const matBrass = scene.addMaterial("Aged_Brass", { roughnessFactor: 0.34, metallicFactor: 0.88 });
  const matGlass = scene.addMaterial("Smoked_Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.45 });
  const matGlow = scene.addMaterial("Warm_Amber_Glow", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.56, 0.14],
  });
  const matFoliage = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  const parts = SHARD.requiredParts;
  const gCurb = scene.createMeshGroup(parts[0]);
  const gMass = scene.createMeshGroup(parts[1]);
  const gWin = scene.createMeshGroup(parts[2]);
  const gEnt = scene.createMeshGroup(parts[3]);
  const gRoof = scene.createMeshGroup(parts[4]);

  // 1. BANQUETA 0.16m CURB
  const mCurbC = gCurb.addPrimitive(matConcrete, "curb_concrete");
  const mCurbB = gCurb.addPrimitive(matBasalt, "curb_basalt");
  const mCurbT = gCurb.addPrimitive(matTerracotta, "curb_tactile");
  const mCurbI = gCurb.addPrimitive(matIron, "curb_iron");
  const mCurbF = gCurb.addPrimitive(matFoliage, "curb_foliage");

  // Full ground foundation slab flush at Y=0.0000
  addMoldedBox(mCurbC, 0, curbH * 0.5, curbCenterZ, curbW, curbH, curbDepth - 0.14, cConcrete, { aoStrength: 0.28 });
  // Beveled front sidewalk lip along +Z
  const curbSegs = clamp(Math.round(curbW / 1.8), 4, 18);
  const segW = curbW / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const sx = -curbW * 0.5 + (i + 0.5) * segW;
    const shade = 0.94 + (i % 2) * 0.08;
    addMoldedBox(mCurbC, sx, curbH * 0.42, curbFrontZ - 0.07, segW - 0.025, curbH * 0.84, 0.14, shadeColor(cCurbEdge, shade));
    addMoldedBox(mCurbC, sx, curbH - 0.02, curbFrontZ - 0.11, segW - 0.025, 0.04, 0.10, shadeColor(cCurbEdge, shade * 1.04));
    // Sidewalk joint ribs along Z
    if (i > 0) {
      addMoldedBox(mCurbB, sx - segW * 0.5, curbH + 0.006, (zFront + curbFrontZ) * 0.5, 0.035, 0.012, sidewalkDepth - 0.18, shadeColor(cConcrete, 0.72));
    }
  }
  // Entrance geometry coordinates (open walkable portal on +Z)
  const doorW = clamp(bldgW * (isCommercial ? 0.4 : 0.34), 2.42, 3.6);
  const doorH = clamp(f0H - 0.38, 3.2, 3.55);
  const maxOffset = Math.max(0, bldgW * 0.5 - doorW * 0.5 - 1.15);
  const doorX = bldgW > 11.5 ? clamp((rng() - 0.5) * maxOffset * 0.55, -maxOffset, maxOffset) : 0;
  const recessD = clamp(bldgD * 0.32, 1.52, 3.0);

  // Tactile warning amber strip in front of sidewalk ramp
  const tactZ = curbFrontZ - 0.32;
  const tactW = clamp(doorW + 0.8, 2.6, curbW - 0.8);
  const nDomes = clamp(Math.floor(tactW / 0.24), 8, 18);
  addMoldedBox(mCurbT, doorX, curbH + 0.008, tactZ, tactW, 0.016, 0.34, cTactile);
  for (let d = 0; d < nDomes; d++) {
    const dx = doorX - tactW * 0.46 + ((tactW * 0.92) * d) / Math.max(1, nDomes - 1);
    for (const rz of [-0.08, 0.08]) {
      mCurbT.addCylinder(dx, curbH + 0.015, tactZ + rz, 0.032, 0.024, 0.02, 6, shadeColor(cTactile, 1.1));
    }
  }
  // Sidewalk bollards flanking entrance path (outside clear opening)
  for (const sgn of [-1, 1]) {
    const bx = doorX + sgn * (doorW * 0.5 + 0.72);
    if (Math.abs(bx) < curbW * 0.5 - 0.35) {
      mCurbI.addCylinder(bx, curbH, curbFrontZ - 0.36, 0.11, 0.085, 0.78, 10, cIron);
      mCurbT.addRing(bx, curbH + 0.62, curbFrontZ - 0.36, 0.08, 0.105, 0.06, 10, cTactile);
      mCurbI.addSphere(bx, curbH + 0.81, curbFrontZ - 0.36, 0.09, 0.06, 0.09, 4, 8, shadeColor(cIron, 1.2));
    }
  }
  // Extra sidewalk tree pit planters on wider facades
  if (bldgW >= 14.5) {
    for (const sgn of [-1, 1]) {
      const px = doorX + sgn * (bldgW * 0.37);
      if (Math.abs(px - doorX) > doorW * 0.5 + 1.8 && Math.abs(px) < curbW * 0.5 - 0.9) {
        const pz = zFront + sidewalkDepth * 0.62;
        addMoldedBox(mCurbC, px, curbH + 0.16, pz, 1.05, 0.32, 0.92, shadeColor(cCantera, 0.92));
        addMoldedBox(mCurbB, px, curbH + 0.28, pz, 0.86, 0.1, 0.74, cBasalt);
        mCurbF.addSphere(px, curbH + 0.55, pz, 0.38, 0.28, 0.34, 5, 7, cFoliage);
      }
    }
  }

  // 2. PRIMARY BUILDING MASS (hollow entrance opening on +Z!)
  const mMassW = gMass.addPrimitive(matWall, "mass_stucco");
  const mMassC = gMass.addPrimitive(matCantera, "mass_cantera");
  const mMassB = gMass.addPrimitive(matBasalt, "mass_basalt");
  const mMassT = gMass.addPrimitive(matTerracotta, "mass_terracotta");

  const coreDepth = bldgD - recessD;
  const coreCz = zBack + coreDepth * 0.5;
  const totalH = roofY - curbH;

  // Rear solid mass strictly behind entrance alcove (z <= zFront - recessD)
  addMoldedBox(mMassW, 0, curbH + totalH * 0.5, coreCz, bldgW, totalH, coreDepth, cWall, { aoStrength: 0.42 });

  // Ground-floor left & right front piers around open entrance_main
  const leftEdge = -bldgW * 0.5;
  const rightEdge = bldgW * 0.5;
  const doorL = doorX - doorW * 0.5;
  const doorR = doorX + doorW * 0.5;
  const leftW = doorL - leftEdge;
  const rightW = rightEdge - doorR;
  const wingCz = zFront - recessD * 0.5;
  if (leftW > 0.08) {
    addMoldedBox(mMassW, leftEdge + leftW * 0.5, curbH + f0H * 0.5, wingCz, leftW, f0H, recessD, cWall, { aoStrength: 0.42 });
  }
  if (rightW > 0.08) {
    addMoldedBox(mMassW, doorR + rightW * 0.5, curbH + f0H * 0.5, wingCz, rightW, f0H, recessD, cWall, { aoStrength: 0.42 });
  }
  // Thin spandrel band above doorway up to floor 1 slab
  const spandrelH = f0H - doorH;
  if (spandrelH > 0.05) {
    addMoldedBox(mMassW, doorX, curbH + doorH + spandrelH * 0.5, wingCz, doorW + 0.04, spandrelH, recessD, shadeColor(cWall, 0.98));
  }
  // Upper floors full front volume over alcove
  if (upperTotal > 0.08) {
    addMoldedBox(mMassW, 0, curbH + f0H + upperTotal * 0.5, wingCz, bldgW, upperTotal, recessD, shadeColor(cWall, 1.02), { aoStrength: 0.36 });
  }

  // Basalt zoclo plinth wrapping exterior walls (gap at entrance_main!)
  const zocloH = 0.68;
  const zocloT = 0.09;
  if (leftW > 0.14) {
    addMoldedBox(mMassB, leftEdge + leftW * 0.5, curbH + zocloH * 0.5, zFront + zocloT * 0.5, leftW + 0.04, zocloH, zocloT, cBasalt);
  }
  if (rightW > 0.14) {
    addMoldedBox(mMassB, doorR + rightW * 0.5, curbH + zocloH * 0.5, zFront + zocloT * 0.5, rightW + 0.04, zocloH, zocloT, cBasalt);
  }
  addMoldedBox(mMassB, 0, curbH + zocloH * 0.5, zBack - zocloT * 0.5, bldgW + 0.14, zocloH, zocloT, cBasalt);
  for (const sgn of [-1, 1]) {
    addMoldedBox(mMassB, sgn * (bldgW * 0.5 + zocloT * 0.5), curbH + zocloH * 0.5, (zFront + zBack) * 0.5, zocloT, zocloH, bldgD + 0.08, cBasalt);
  }

  // Corner rusticated cantera quoins along all 4 vertical edges
  const quoinH = 0.42;
  const nQuoins = Math.floor((totalH - zocloH - 0.3) / (quoinH + 0.08));
  for (let q = 0; q < nQuoins; q++) {
    const qy = curbH + zocloH + 0.25 + q * (quoinH + 0.08);
    const qw = q % 2 === 0 ? 0.44 : 0.28;
    const qd = q % 2 === 0 ? 0.28 : 0.44;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cxq = sx * (bldgW * 0.5 - qw * 0.5 + 0.06);
        const czq = (sz > 0 ? zFront : zBack) - sz * (qd * 0.5 - 0.06);
        addMoldedBox(mMassC, cxq, qy, czq, qw, quoinH - 0.04, qd, shadeColor(cCantera, 0.94 + (q % 2) * 0.07));
      }
    }
  }

  // Horizontal stringcourses & perimeter roofline cornice molding
  const massCz = (zFront + zBack) * 0.5;
  for (let fl = 1; fl < floors; fl++) {
    const fy = curbH + f0H + (fl - 1) * upperFloorH;
    mMassC.addCorniceProfile(0, fy - 0.14, massCz, bldgW, 0.28, null, shadeColor(cCantera, 1.02), {
      height: 0.28,
      wrapRect: [bldgW + 0.02, bldgD + 0.02],
    });
  }
  mMassC.addCorniceProfile(0, roofY - 0.38, massCz, bldgW, 0.38, null, shadeColor(cTrim, 1.04), {
    height: 0.38,
    wrapRect: [bldgW + 0.04, bldgD + 0.04],
  });

  // Ground-to-roof pilasters on front facade
  const nFrontBays = clamp(Math.floor(bldgW / 3.3), 2, 6);
  const bayW = (bldgW - 0.9) / nFrontBays;
  for (let i = 0; i <= nFrontBays; i++) {
    const px = -bldgW * 0.5 + 0.45 + i * bayW;
    const inDoor = Math.abs(px - doorX) < doorW * 0.5 + 0.28;
    const pStart = inDoor ? curbH + f0H : curbH + zocloH;
    const pH = roofY - 0.38 - pStart;
    if (pH > 0.3) {
      addMoldedBox(mMassC, px, pStart + pH * 0.5, zFront + 0.09, 0.28, pH, 0.18, shadeColor(cCantera, 0.96));
    }
  }
  // Terracotta accent apron band under roofline (style variant)
  if (styleIdx === 2 || styleIdx === 3 || isCommercial) {
    addMoldedBox(mMassT, 0, curbH + f0H - 0.22, zFront + 0.14, bldgW + 0.14, 0.18, 0.28, cTerracotta);
  }
  // Side & rear facade pilasters for 360-degree craft
  const nSideBays = clamp(Math.floor(bldgD / 4.2), 2, 5);
  for (let i = 1; i < nSideBays; i++) {
    const pz = zBack + (bldgD * i) / nSideBays;
    for (const sgn of [-1, 1]) {
      addMoldedBox(mMassC, sgn * (bldgW * 0.5 + 0.06), curbH + zocloH + (totalH - zocloH - 0.4) * 0.5, pz, 0.12, totalH - zocloH - 0.4, 0.24, shadeColor(cCantera, 0.92));
    }
  }

  // 3. STREET FACADE WINDOWS & BALCONIES
  const mWinG = gWin.addPrimitive(matGlass, "win_glass");
  const mWinL = gWin.addPrimitive(matGlow, "win_glow");
  const mWinC = gWin.addPrimitive(matCantera, "win_cantera");
  const mWinI = gWin.addPrimitive(matIron, "win_iron");
  const mWinW = gWin.addPrimitive(matWood, "win_wood");
  const mWinF = gWin.addPrimitive(matFoliage, "win_foliage");

  const winOptsBase = { cSill: cCantera, cGlass, cGlow, cIron, cWood, recess: 0.2 };
  const addW = (cx, cy, cz, w, h, side, extra) =>
    addWindowUnit(mWinG, mWinL, mWinC, mWinI, mWinW, cx, cy, cz, w, h, side, { ...winOptsBase, ...extra });

  // Upper floor front windows (+Z)
  for (let fl = 1; fl < floors; fl++) {
    const wy = curbH + f0H + (fl - 0.48) * upperFloorH;
    const wh = clamp(upperFloorH * 0.58, 1.45, 2.05);
    for (let i = 0; i < nFrontBays; i++) {
      const wx = -bldgW * 0.5 + 0.45 + (i + 0.5) * bayW;
      const ww = clamp(bayW * 0.5, 1.12, 1.95);
      addW(wx, wy, zFront + 0.04, ww, wh, "+Z", {
        lit: (i + fl + styleIdx) % 3 === 0,
        balcony: fl === 1 || styleIdx !== 0,
        balconyDepth: styleIdx === 0 ? 0.58 : 0.7,
        shutters: (styleIdx === 1 || styleIdx === 3) && ww < 1.65 && bayW >= 2.8,
      });
    }
  }
  // Ground-floor flanking front windows (avoid entrance_main!)
  const gfWinY = curbH + 1.98;
  const gfWinH = 1.72;
  for (const seg of [
    [leftEdge + 0.42, doorL - 0.42],
    [doorR + 0.42, rightEdge - 0.42],
  ]) {
    const sw = seg[1] - seg[0];
    if (sw >= 1.25) {
      const cnt = Math.min(2, Math.max(1, Math.floor(sw / 2.6)));
      for (let i = 0; i < cnt; i++) {
        const wx = seg[0] + ((i + 0.5) * sw) / cnt;
        const ww = clamp((sw / cnt) * 0.62, 0.9, 1.85);
        addW(wx, gfWinY, zFront + 0.04, ww, gfWinH, "+Z", {
          lit: isCommercial || i % 2 === 0,
          shutters: false,
        });
      }
    }
  }
  // Side & rear windows for complete 360-degree articulation
  const nSideWin = clamp(Math.floor(bldgD / 5.2), 1, 3);
  for (let i = 0; i < nSideWin; i++) {
    const wz = zBack + (bldgD * (i + 0.5)) / nSideWin;
    if (wz > zFront - 1.2) continue;
    for (const sgn of [-1, 1]) {
      addW(sgn * (bldgW * 0.5 + 0.02), curbH + f0H + upperFloorH * 0.52, wz, 1.15, 1.45, sgn > 0 ? "+X" : "-X", {
        lit: i === 0 && sgn > 0,
        recess: 0.14,
      });
    }
  }
  const nRearWin = clamp(Math.floor(bldgW / 4.8), 1, 3);
  for (let i = 0; i < nRearWin; i++) {
    const wx = -bldgW * 0.4 + ((bldgW * 0.8) * (i + 0.5)) / nRearWin;
    addW(wx, curbH + f0H + upperFloorH * 0.52, zBack - 0.02, 1.25, 1.45, "-Z", {
      lit: i === 1,
      recess: 0.14,
    });
  }

  // 4. OPEN WALKABLE ENTRANCE_MAIN ON +Z
  const mEntC = gEnt.addPrimitive(matCantera, "ent_cantera");
  const mEntW = gEnt.addPrimitive(matWood, "ent_parota");
  const mEntI = gEnt.addPrimitive(matIron, "ent_iron");
  const mEntB = gEnt.addPrimitive(matBrass, "ent_brass");
  const mEntT = gEnt.addPrimitive(matTerracotta, "ent_terracotta");
  const mEntG = gEnt.addPrimitive(matGlow, "ent_glow");
  const mEntF = gEnt.addPrimitive(matFoliage, "ent_foliage");
  const mEntGl = gEnt.addPrimitive(matGlass, "ent_glass");

  // Recessed vestibule floor threshold + inner stone jamb reveals + ceiling soffit
  addMoldedBox(mEntC, doorX, curbH + 0.02, zFront - recessD * 0.5 + 0.08, doorW + 0.12, 0.04, recessD + 0.18, shadeColor(cCantera, 0.86));
  for (const sgn of [-1, 1]) {
    const jx = doorX + sgn * (doorW * 0.5 + 0.12);
    addMoldedBox(mEntC, jx, curbH + doorH * 0.5, zFront + 0.06, 0.24, doorH, 0.34, shadeColor(cCantera, 1.02));
    addMoldedBox(mEntC, jx, curbH + 0.26, zFront + 0.09, 0.34, 0.52, 0.42, shadeColor(cCantera, 0.9));
    addMoldedBox(mEntC, jx, curbH + doorH - 0.18, zFront + 0.09, 0.34, 0.22, 0.42, shadeColor(cCantera, 1.06));
    // Inner reveal lining wall
    addMoldedBox(mEntC, doorX + sgn * (doorW * 0.5 - 0.01), curbH + doorH * 0.5, zFront - recessD * 0.5, 0.05, doorH, recessD, shadeColor(cTrim, 0.94));
  }
  // Soffit ceiling & overhead molded arch/lintel + proud keystone (strictly above doorH!)
  addMoldedBox(mEntC, doorX, curbH + doorH - 0.02, zFront - recessD * 0.5, doorW, 0.06, recessD, shadeColor(cTrim, 0.82));
  addMoldedBox(mEntC, doorX, curbH + doorH + 0.16, zFront + 0.12, doorW + 0.62, 0.32, 0.38, shadeColor(cCantera, 1.04));
  addMoldedBox(mEntC, doorX, curbH + doorH + 0.22, zFront + 0.26, 0.36, 0.46, 0.22, shadeColor(cCantera, 1.1));
  if (doorW >= 2.65) {
    mEntC.addArch(doorX, curbH + doorH - 0.02, zFront + 0.14, doorW + 0.38, 0.45, 0.28, 0.24, 12, shadeColor(cCantera, 1.05), {
      spandrel: false,
      keystone: true,
    });
  }

  // Projecting wrought-iron & terracotta barrel-tile rain canopy (tejadillo) above portal
  const canDepth = clamp(sidewalkDepth * 0.62, 0.72, 1.12);
  const canY = curbH + doorH + 0.24;
  addMoldedBox(mEntI, doorX, canY, zFront + canDepth * 0.5, doorW + 0.68, 0.06, canDepth, cIron);
  const nTileRibs = clamp(Math.round((doorW + 0.64) / 0.28), 8, 16);
  for (let i = 0; i < nTileRibs; i++) {
    const rx = doorX - (doorW + 0.52) * 0.5 + ((doorW + 0.52) * i) / (nTileRibs - 1);
    const tilt = shadeColor(cTerracotta, 0.92 + (i % 3) * 0.07);
    addMoldedBox(mEntT, rx, canY + 0.09, zFront + canDepth * 0.48, 0.14, 0.09, canDepth - 0.08, tilt);
  }
  for (const sgn of [-1, 1]) {
    const sx = doorX + sgn * (doorW * 0.5 + 0.24);
    mEntI.addTube([[sx, canY - 0.34, zFront + 0.08], [sx, canY - 0.02, zFront + canDepth * 0.82]], 0.025, 6, cIron);
  }

  // Double-leaf parota wood door recessed at the VERY BACK of the alcove
  const backDoorZ = zFront - recessD + 0.08;
  const leafW = doorW * 0.46;
  const leafH = doorH - 0.62;
  addMoldedBox(mEntW, doorX, curbH + leafH * 0.5, backDoorZ, doorW, leafH, 0.1, shadeColor(cWood, 0.82));
  for (const sgn of [-1, 1]) {
    const lx = doorX + sgn * (leafW * 0.5 + 0.02);
    addMoldedBox(mEntW, lx, curbH + leafH * 0.5, backDoorZ + 0.06, leafW - 0.04, leafH - 0.06, 0.06, cWood);
    for (const py of [0.62, 1.48, 2.18]) {
      if (py < leafH - 0.2) {
        addMoldedBox(mEntW, lx, curbH + py, backDoorZ + 0.1, leafW - 0.26, 0.56, 0.035, shadeColor(cWood, 1.15));
      }
    }
    // Brass pull handle
    mEntB.addCylinder(doorX + sgn * 0.14, curbH + 1.05, backDoorZ + 0.15, 0.022, 0.022, 0.36, 8, cBrass);
  }
  // Transom glass & iron grille above wood door
  addMoldedBox(mEntGl, doorX, curbH + leafH + 0.3, backDoorZ + 0.03, doorW - 0.12, 0.56, 0.04, cGlass);
  addMoldedBox(mEntG, doorX, curbH + leafH + 0.28, backDoorZ + 0.01, doorW * 0.62, 0.34, 0.02, cGlow);
  for (let g = -3; g <= 3; g++) {
    addMoldedBox(mEntI, doorX + g * (doorW * 0.12), curbH + leafH + 0.3, backDoorZ + 0.07, 0.025, 0.56, 0.03, cIron);
  }

  // Vestibule ceiling warm hanging lantern + flanking wall sconces
  mEntI.addCylinder(doorX, curbH + doorH - 0.42, zFront - recessD * 0.5, 0.016, 0.016, 0.38, 6, cIron);
  mEntG.addSphere(doorX, curbH + doorH - 0.5, zFront - recessD * 0.5, 0.13, 0.16, 0.13, 5, 8, cGlow);
  for (const sgn of [-1, 1]) {
    const scX = doorX + sgn * (doorW * 0.5 + 0.36);
    if (Math.abs(scX) < bldgW * 0.5 - 0.15) {
      addMoldedBox(mEntI, scX, curbH + 2.38, zFront + 0.12, 0.12, 0.24, 0.18, cIron);
      mEntG.addSphere(scX, curbH + 2.48, zFront + 0.22, 0.09, 0.11, 0.09, 5, 8, cGlow);
    }
    // Flanking carved terracotta urn planters
    const ux = doorX + sgn * (doorW * 0.5 + 0.46);
    if (Math.abs(ux) < bldgW * 0.5 - 0.25) {
      const uz = zFront + 0.38;
      mEntT.addLathe(ux, curbH, uz, [[0.14, 0], [0.22, 0.06], [0.16, 0.14], [0.26, 0.34], [0.24, 0.48], [0.28, 0.52], [0.21, 0.52], [0.19, 0.4]], 10, cTerracotta);
      mEntF.addSphere(ux, curbH + 0.72, uz, 0.26, 0.32, 0.26, 5, 8, shadeColor(cFoliage, sgn > 0 ? 1.06 : 0.94));
      mEntF.addSphere(ux + 0.08 * sgn, curbH + 0.94, uz - 0.05, 0.18, 0.2, 0.18, 4, 7, shadeColor(cFoliage, 1.14));
    }
  }

  // 5. AZOTEA ROOF PARAPET + TINACO + HVAC + PERGOLA
  const mRoofT = gRoof.addPrimitive(matTerracotta, "roof_terracotta");
  const mRoofC = gRoof.addPrimitive(matCantera, "roof_cantera");
  const mRoofB = gRoof.addPrimitive(matBasalt, "roof_dark");
  const mRoofW = gRoof.addPrimitive(matWood, "roof_pergola");
  const mRoofI = gRoof.addPrimitive(matIron, "roof_iron");
  const mRoofF = gRoof.addPrimitive(matFoliage, "roof_foliage");

  // Waterproofed terracotta membrane deck
  addMoldedBox(mRoofT, 0, roofY + 0.05, massCz, bldgW - 0.34, 0.1, bldgD - 0.34, cRoof);

  // 4-sided raised masonry parapet wall + beveled coping stones
  const pw = 0.26;
  addMoldedBox(mRoofC, 0, roofY + parapetH * 0.5, zFront - pw * 0.5, bldgW, parapetH, pw, cCantera);
  addMoldedBox(mRoofC, 0, roofY + parapetH * 0.5, zBack + pw * 0.5, bldgW, parapetH, pw, cCantera);
  for (const sgn of [-1, 1]) {
    addMoldedBox(mRoofC, sgn * (bldgW * 0.5 - pw * 0.5), roofY + parapetH * 0.5, massCz, pw, parapetH, bldgD - pw * 2, cCantera);
  }
  addMoldedBox(mRoofT, 0, roofY + parapetH + 0.04, zFront - pw * 0.5, bldgW + 0.1, 0.08, pw + 0.1, shadeColor(cTerracotta, 0.96));
  addMoldedBox(mRoofT, 0, roofY + parapetH + 0.04, zBack + pw * 0.5, bldgW + 0.1, 0.08, pw + 0.1, shadeColor(cTerracotta, 0.96));
  for (const sgn of [-1, 1]) {
    addMoldedBox(mRoofT, sgn * (bldgW * 0.5 - pw * 0.5), roofY + parapetH + 0.04, massCz, pw + 0.1, 0.08, bldgD - pw * 1.4, shadeColor(cTerracotta, 0.96));
  }

  // Drainage scuppers along front parapet
  for (const sgn of [-0.32, 0.32]) {
    mRoofI.addCylinder(sgn * bldgW, roofY + 0.14, zFront + 0.08, 0.06, 0.055, 0.2, 8, cIron);
  }

  // Rooftop tinaco (elevated ribbed water tank strictly below maxAzoteaTop)
  const tx = clamp(-bldgW * 0.26, -bldgW * 0.5 + 1.0, bldgW * 0.5 - 1.0);
  const tz = clamp(zBack + bldgD * 0.28, zBack + 1.0, zFront - 1.0);
  const maxEquipH = Math.max(0.85, maxAzoteaTop - roofY - 0.14);
  const standH = Math.min(0.45, maxEquipH * 0.34);
  const tankH = Math.min(0.92, maxEquipH - standH);
  if (tankH >= 0.45) {
    addMoldedBox(mRoofB, tx, roofY + 0.12, tz, 1.05, 0.12, 1.05, cBasalt);
    for (const sx of [-0.38, 0.38]) {
      for (const sz of [-0.38, 0.38]) {
        mRoofI.addCylinder(tx + sx, roofY + 0.18, tz + sz, 0.032, 0.032, standH, 6, cIron);
      }
    }
    const tankY = roofY + 0.18 + standH;
    mRoofB.addLathe(tx, tankY, tz, [[0, 0], [0.46, 0], [0.48, tankH * 0.22], [0.46, tankH * 0.28], [0.48, tankH * 0.55], [0.46, tankH * 0.62], [0.48, tankH * 0.85], [0.36, tankH * 0.94], [0.22, tankH], [0, tankH]], 14, cTinaco);
    mRoofI.addTube([[tx + 0.48, tankY + 0.18, tz], [tx + 0.64, tankY + 0.18, tz], [tx + 0.64, roofY + 0.12, tz]], 0.028, 6, cIron);
  }

  // HVAC condenser unit on concrete pad
  const hx = clamp(bldgW * 0.28, -bldgW * 0.5 + 0.95, bldgW * 0.5 - 0.95);
  const hz = tz;
  if (Math.abs(hx - tx) > 1.25) {
    addMoldedBox(mRoofB, hx, roofY + 0.12, hz, 0.92, 0.12, 0.64, cBasalt);
    addMoldedBox(mRoofC, hx, roofY + 0.46, hz, 0.82, 0.56, 0.5, cHvac);
    mRoofI.addRing(hx - 0.12, roofY + 0.22, hz + 0.26, 0.15, 0.19, 0.05, 10, cIron);
    for (let s = 0; s < 5; s++) {
      addMoldedBox(mRoofI, hx + 0.24, roofY + 0.26 + s * 0.09, hz + 0.26, 0.22, 0.025, 0.03, cIron);
    }
  }

  // Parota wood terrace pergola + slats on front half of azotea
  const pW = clamp(bldgW * 0.54, 2.2, 6.2);
  const pD = clamp(bldgD * 0.34, 1.5, 4.2);
  const pCz = clamp(zFront - pD * 0.5 - 0.72, zBack + 1.2, zFront - 0.8);
  const pH = Math.min(1.08, maxAzoteaTop - roofY - 0.18);
  if (pH >= 0.65 && pW >= 1.8 && pD >= 1.2) {
    const pLeft = -pW * 0.5;
    const pRight = pW * 0.5;
    const pTop = roofY + 0.1 + pH;
    for (const sx of [pLeft + 0.12, pRight - 0.12]) {
      for (const sz of [pCz - pD * 0.44, pCz + pD * 0.44]) {
        addMoldedBox(mRoofW, sx, roofY + 0.1 + pH * 0.5, sz, 0.14, pH, 0.14, shadeColor(cWood, 0.88));
      }
      addMoldedBox(mRoofW, sx, pTop - 0.06, pCz, 0.16, 0.14, pD + 0.26, shadeColor(cWood, 0.96));
    }
    const nSlats = clamp(Math.round(pD / 0.24), 6, 18);
    for (let s = 0; s < nSlats; s++) {
      const sz = pCz - pD * 0.48 + ((pD * 0.96) * s) / Math.max(1, nSlats - 1);
      addMoldedBox(mRoofW, 0, pTop + 0.04, sz, pW + 0.3, 0.07, 0.08, shadeColor(cWood, 1.05 + (s % 2) * 0.05));
    }
  }

  // Solar thermal collector rack (warm bronze-charcoal, zero blue!)
  const scX = 0;
  const scZ = clamp(zBack + 0.95, zBack + 0.75, zFront - 1.1);
  if (Math.abs(scX - tx) > 0.75 && bldgW >= 6.0 && bldgD >= 5.2) {
    for (let t = -3; t <= 3; t++) {
      addMoldedBox(mRoofB, scX + t * 0.16, roofY + 0.34, scZ, 0.09, 0.09, 0.78, cSolar);
    }
    addMoldedBox(mRoofI, scX, roofY + 0.42, scZ - 0.36, 1.24, 0.16, 0.18, cHvac);
  }

  // ADAPTIVE DETAIL PASS: hit [targetTris.min + 400, min(max - 1200, min + 4500)]
  const targetMin = SHARD.targetTris.min + 450;
  const targetCap = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4400);
  const currentTris = () =>
    countGroupTris(scene, gCurb) + countGroupTris(scene, gMass) + countGroupTris(scene, gWin) + countGroupTris(scene, gEnt) + countGroupTris(scene, gRoof);

  // Stage A: cornice dentil course along +Z
  if (currentTris() < targetMin) {
    const nDent = clamp(Math.floor(bldgW / 0.38), 10, 48);
    for (let i = 0; i < nDent && currentTris() < targetCap; i++) {
      const dx = -bldgW * 0.48 + ((bldgW * 0.96) * i) / Math.max(1, nDent - 1);
      addMoldedBox(mMassC, dx, roofY - 0.46, zFront + 0.12, 0.14, 0.14, 0.16, shadeColor(cTrim, 1.06));
    }
  }
  // Stage B: terracotta parapet coping barrel tiles along +Z and -Z
  if (currentTris() < targetMin) {
    const nTiles = clamp(Math.floor(bldgW / 0.28), 12, 60);
    for (let i = 0; i < nTiles && currentTris() < targetCap; i++) {
      const tx2 = -bldgW * 0.48 + ((bldgW * 0.96) * i) / Math.max(1, nTiles - 1);
      mRoofT.addCylinder(tx2, roofY + parapetH + 0.08, zFront - pw * 0.5, 0.075, 0.065, 0.11, 6, shadeColor(cTerracotta, 0.92 + (i % 3) * 0.06));
      if (currentTris() < targetCap) {
        mRoofT.addCylinder(tx2, roofY + parapetH + 0.08, zBack + pw * 0.5, 0.075, 0.065, 0.11, 6, shadeColor(cTerracotta, 0.9 + (i % 3) * 0.06));
      }
    }
  }
  // Stage C: rooftop terracotta planter pots with multi-lobe greenery
  let potIdx = 0;
  while (currentTris() < targetMin && potIdx < 16) {
    const px = -bldgW * 0.38 + ((bldgW * 0.76) * (potIdx % 8)) / 7;
    const pz = potIdx < 8 ? zFront - 0.62 : zBack + 0.62;
    mRoofT.addLathe(px, roofY + 0.1, pz, [[0.14, 0], [0.22, 0.18], [0.2, 0.36], [0.24, 0.42], [0.16, 0.42]], 10, cTerracotta);
    mRoofF.addSphere(px, roofY + 0.62, pz, 0.24, 0.22, 0.24, 5, 7, shadeColor(cFoliage, 0.92 + (potIdx % 3) * 0.09));
    potIdx++;
  }
  // Stage D: vertical wrought-iron louver fin screen on front upper facade
  let finRow = 0;
  while (currentTris() < targetMin && finRow < 4) {
    const nFins = clamp(Math.floor(bldgW / 0.26), 14, 48);
    const fy = curbH + f0H + 0.38 + (finRow % 2) * (upperFloorH * 0.5);
    const fz = zFront + 0.16 + Math.floor(finRow / 2) * 0.09;
    for (let i = 0; i < nFins && currentTris() < targetCap; i++) {
      const fx = -bldgW * 0.44 + ((bldgW * 0.88) * i) / Math.max(1, nFins - 1);
      addMoldedBox(mWinI, fx, fy, fz, 0.032, 0.32, 0.06, shadeColor(cIron, 1.06));
    }
    finRow++;
  }
  // Stage E: additional sculpted azotea barrel-tile courses on parapet ring
  let extraPass = 0;
  while (currentTris() < targetMin && extraPass < 6) {
    const nS = 18 + extraPass * 4;
    const pz = zFront - 0.58 - extraPass * 0.28;
    if (pz < zBack + 0.8) break;
    for (let i = 0; i < nS && currentTris() < targetCap; i++) {
      const rx = -bldgW * 0.4 + ((bldgW * 0.8) * i) / Math.max(1, nS - 1);
      mRoofT.addSphere(rx, roofY + 0.14, pz, 0.09, 0.07, 0.09, 4, 6, shadeColor(cTerracotta, 0.88 + (i % 4) * 0.07));
    }
    extraPass++;
  }

  // Build scene graph hierarchy
  const childIds = [
    scene.addNode({ name: parts[0], mesh: gCurb.index }),
    scene.addNode({ name: parts[1], mesh: gMass.index }),
    scene.addNode({ name: parts[2], mesh: gWin.index }),
    scene.addNode({ name: parts[3], mesh: gEnt.index }),
    scene.addNode({ name: parts[4], mesh: gRoof.index }),
  ];
  scene.addNode({ name: SHARD.id + "_Root", children: childIds, isRoot: true });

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
    uiAccentHex: sanitizeWarmHex(SHARD.uiAccentHex, "#D8914E"),
    parts: SHARD.requiredParts,
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { id: SHARD.id, glbPath, manifestPath, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`[BUILT] ${res.id}: ${res.stats.triangles} tris | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`);
}
