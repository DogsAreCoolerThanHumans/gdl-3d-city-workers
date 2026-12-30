#!/usr/bin/env node
/**
 * Wave-17 Guadalajara Block Shard Builder: B2319
 * Bloque Rafael Sanzio Calle Wolfgang Amadeus Mozart #2319 (Rafael Sanzio)
 * Style: Tapatia Colonial Contemporanea | Footprint: 12.4m x 7.5m x 7.6m
 * License: MIT | Author: agyr
 * Standalone pure-ESM builder using ../../scripts/gltf_builder.mjs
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

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "B2319";
const BUILDER_NAME = "build_B2319.mjs";
const AUTHOR_ALIAS = "agyr";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error("Shard not found in WORK_QUEUE.json: " + id);
  }
  return entry;
}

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

function isCoolBlue(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeWarmHex(hex, fallback) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean) || isCoolBlue("#" + clean)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function mixRgba(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
    a[3] + (b[3] - a[3]) * k,
  ];
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let idx = 0;
  let current = grp.addPrimitive(materialIndex, baseName + "_p" + idx);
  return {
    get(needVerts = 256) {
      if (current.vertexCount > 0 && current.vertexCount + needVerts > maxVerts) {
        idx++;
        current = grp.addPrimitive(materialIndex, baseName + "_p" + idx);
      }
      return current;
    },
  };
}

function parseStreetName(entry) {
  const brief = String(entry.architecturalBrief || "");
  const m = brief.match(/OSM\s+\d+F\s+([^;]+)/i);
  if (m && m[1].trim()) return m[1].trim();
  return String(entry.streetName || entry.district || "Calle Guadalajara");
}

function parseFloors(entry, heightY) {
  const brief = String(entry.architecturalBrief || "");
  const m = brief.match(/OSM\s+(\d+)F/i);
  if (m) return clamp(parseInt(m[1], 10), 1, 8);
  return clamp(Math.round(heightY / 3.65), 2, 6);
}

/**
 * Splits a +Z horizontal wall span into left bay, right bay, and upper lintel
 * around the open entrance_main aperture [openX0, openX1] x [y0, openTopY].
 */
function addSplitWallZ(mb, halfW, wallZ, wallThick, y0, y1, openX0, openX1, openTopY, rgba, opts = {}) {
  const h = y1 - y0;
  if (h <= 0.01) return;
  const lowTop = Math.min(openTopY, y1);
  const lowH = lowTop - y0;
  if (lowH > 0.01) {
    const leftW = openX0 + halfW;
    if (leftW > 0.015) {
      mb.addBox(-halfW + leftW * 0.5, y0 + lowH * 0.5, wallZ, leftW, lowH, wallThick, rgba, opts);
    }
    const rightW = halfW - openX1;
    if (rightW > 0.015) {
      mb.addBox(openX1 + rightW * 0.5, y0 + lowH * 0.5, wallZ, rightW, lowH, wallThick, rgba, opts);
    }
  }
  const upH = y1 - Math.max(openTopY, y0);
  if (upH > 0.015) {
    mb.addBox(0, Math.max(openTopY, y0) + upH * 0.5, wallZ, halfW * 2, upH, wallThick, rgba, opts);
  }
}

/**
 * Places a box in local facade coordinates along one of the 4 exterior faces:
 * side = "+Z" | "-Z" | "+X" | "-X".
 * u = horizontal tangent offset, out = outward offset from face plane.
 */
function facePoint(side, halfW, halfD, u, out) {
  if (side === "+Z") return { x: u, z: halfD + out, yaw: 0, nx: 0, nz: 1 };
  if (side === "-Z") return { x: -u, z: -halfD - out, yaw: Math.PI, nx: 0, nz: -1 };
  if (side === "+X") return { x: halfW + out, z: -u, yaw: Math.PI * 0.5, nx: 1, nz: 0 };
  return { x: -halfW - out, z: u, yaw: -Math.PI * 0.5, nx: -1, nz: 0 };
}

function addWindowUnit(pools, cfg) {
  const {
    side, halfW, halfD, u, yBottom, winW, winH,
    styleIdx, hasBalcony, hasFlowerBox, hasLouvers, lit,
    colTrim, colStone, colIron, colBronze, colWood, colTerra, colLeaf, colGlass, colGlow,
    groundY, rng,
  } = cfg;
  const ao = { groundY };
  const cy = yBottom + winH * 0.5;
  const p = (out, du = 0) => facePoint(side, halfW, halfD, u + du, out);

  const mbSt = pools.stone.get(640);
  const mbGl = pools.glass.get(160);
  const mbMt = pools.metal.get(960);
  const mbWd = pools.wood.get(360);
  const mbOl = pools.glow.get(160);
  const mbPl = pools.plant.get(400);

  // Dark recessed backing box + warm tinted reflective glass + optional interior amber glow
  const fBack = p(0.012);
  mbMt.addBox(fBack.x, cy, fBack.z, winW + 0.02, winH + 0.02, 0.028, shadeColor(colIron, 0.72), { ...ao, yaw: fBack.yaw });

  const fGlass = p(0.030);
  mbGl.addBox(fGlass.x, cy, fGlass.z, winW - 0.08, winH - 0.08, 0.024, colGlass, { ...ao, yaw: fGlass.yaw });

  if (lit) {
    const fGlow = p(0.044);
    mbOl.addBox(fGlow.x, cy + winH * 0.05, fGlow.z, winW * 0.68, winH * 0.58, 0.010, shadeColor(colGlow, 0.88 + 0.14 * rng()), {
      groundY,
      aoStrength: 0.05,
      yaw: fGlow.yaw,
    });
  }

  // Outer sculpted stone casing (left, right, top, bottom jambs)
  const jw = 0.095;
  const jd = 0.115;
  const pTop = p(jd * 0.5);
  mbSt.addBox(pTop.x, yBottom + winH + jw * 0.45, pTop.z, winW + jw * 2.1, jw, jd, colStone, { ...ao, yaw: pTop.yaw });
  for (const sgn of [-1, 1]) {
    const pj = p(jd * 0.46, sgn * (winW * 0.5 + jw * 0.45));
    mbSt.addBox(pj.x, cy, pj.z, jw, winH + jw * 0.2, jd * 0.92, colTrim, { ...ao, yaw: pj.yaw });
  }

  // Projecting stone sill + twin corbel brackets
  const sillD = 0.20;
  const pSill = p(sillD * 0.5);
  mbSt.addBox(pSill.x, yBottom - 0.055, pSill.z, winW + jw * 2.6, 0.11, sillD, shadeColor(colStone, 1.03), { ...ao, yaw: pSill.yaw });
  for (const sgn of [-1, 1]) {
    const pc = p(0.085, sgn * Math.min(winW * 0.36, winW * 0.5 - 0.12));
    mbSt.addBox(pc.x, yBottom - 0.155, pc.z, 0.12, 0.11, 0.14, shadeColor(colTrim, 0.90), { ...ao, yaw: pc.yaw });
  }

  // Upper hood lintel molding + style-specific keystone or timber louver eyebrow
  const hoodD = styleIdx === 0 || styleIdx === 3 ? 0.22 : 0.26;
  const pHood = p(hoodD * 0.5);
  mbSt.addBox(pHood.x, yBottom + winH + jw + 0.07, pHood.z, winW + jw * 3.1, 0.12, hoodD, shadeColor(colStone, 1.04), { ...ao, yaw: pHood.yaw });
  if (styleIdx === 0 || styleIdx === 3) {
    const pk = p(hoodD * 0.54);
    mbSt.addBox(pk.x, yBottom + winH + jw * 0.72, pk.z, 0.16, 0.22, 0.15, shadeColor(colTrim, 1.06), { ...ao, yaw: pk.yaw });
  }

  // Muntin bars (vertical + horizontal mullions)
  const vCols = winW >= 1.75 ? 2 : 1;
  for (let c = 1; c <= vCols; c++) {
    const frac = c / (vCols + 1) - 0.5;
    const pm = p(0.054, frac * (winW - 0.08));
    mbMt.addBox(pm.x, cy, pm.z, 0.036, winH - 0.06, 0.040, colBronze, { ...ao, yaw: pm.yaw });
  }
  const hRows = winH >= 1.7 ? 2 : 1;
  for (let r = 1; r <= hRows; r++) {
    const my = yBottom + (r / (hRows + 1)) * winH;
    const pm = p(0.056);
    mbMt.addBox(pm.x, my, pm.z, winW - 0.06, 0.036, 0.040, colBronze, { ...ao, yaw: pm.yaw });
  }

  // Parota vertical louver shutters (Barragan / Modern styles)
  if (hasLouvers && winW >= 1.0) {
    for (const sgn of [-1, 1]) {
      const lx = sgn * (winW * 0.5 + 0.20);
      const pf = p(0.085, lx);
      mbWd.addBox(pf.x, cy, pf.z, 0.22, winH, 0.055, colWood, { ...ao, yaw: pf.yaw });
      for (let sl = -2; sl <= 2; sl++) {
        const py = cy + sl * (winH * 0.17);
        const ps = p(0.112, lx);
        mbWd.addBox(ps.x, py, ps.z, 0.20, 0.028, 0.065, shadeColor(colWood, 1.12), { ...ao, yaw: ps.yaw });
      }
    }
  }

  // Wrought-iron balcony (herreria) with cantilevered stone slab & balusters
  if (hasBalcony) {
    const balW = winW + 0.44;
    const balD = clamp(0.46 + (styleIdx === 0 ? 0.12 : 0.0), 0.42, 0.62);
    const slabY = yBottom - 0.08;
    const pSlab = p(balD * 0.5);
    mbSt.addBox(pSlab.x, slabY, pSlab.z, balW, 0.13, balD, colStone, { ...ao, yaw: pSlab.yaw });

    // Bracket corbels beneath balcony slab
    for (const sgn of [-1, 1]) {
      const pb = p(balD * 0.42, sgn * (balW * 0.36));
      mbSt.addBox(pb.x, slabY - 0.14, pb.z, 0.14, 0.16, balD * 0.62, shadeColor(colTrim, 0.88), { ...ao, yaw: pb.yaw });
    }

    const railH = Math.min(0.96, winH * 0.56);
    const railTopY = slabY + 0.065 + railH;
    const railBotY = slabY + 0.14;
    const pL = p(0.05, -balW * 0.47);
    const pFL = p(balD - 0.06, -balW * 0.47);
    const pFR = p(balD - 0.06, balW * 0.47);
    const pR = p(0.05, balW * 0.47);

    mbMt.addTube(
      [[pL.x, railTopY, pL.z], [pFL.x, railTopY, pFL.z], [pFR.x, railTopY, pFR.z], [pR.x, railTopY, pR.z]],
      0.022,
      5,
      colBronze,
      ao
    );
    mbMt.addTube(
      [[pL.x, railBotY, pL.z], [pFL.x, railBotY, pFL.z], [pFR.x, railBotY, pFR.z], [pR.x, railBotY, pR.z]],
      0.015,
      5,
      colIron,
      ao
    );

    const nBal = clamp(Math.round(balW / 0.24), 5, 9);
    for (let i = 0; i < nBal; i++) {
      const t = nBal === 1 ? 0 : i / (nBal - 1) - 0.5;
      const pb = p(balD - 0.06, t * (balW * 0.90));
      mbMt.addCylinder(pb.x, railBotY, pb.z, 0.013, 0.013, railTopY - railBotY, 5, colIron, {
        ...ao,
        capTop: false,
        capBottom: false,
      });
    }
    // Decorative wrought-iron medallion plate on front rail
    if (styleIdx !== 2) {
      const pm = p(balD - 0.055, 0);
      const my = (railBotY + railTopY) * 0.5;
      mbMt.addBox(pm.x, my, pm.z, 0.22, 0.22, 0.036, colBronze, { ...ao, yaw: pm.yaw });
      mbMt.addBox(pm.x, my, pm.z, 0.12, 0.12, 0.052, colIron, { ...ao, yaw: pm.yaw });
    }

    if (hasFlowerBox) {
      const pfx = p(balD - 0.20, balW * 0.22);
      const boxW = Math.min(0.68, balW * 0.42);
      mbWd.addBox(pfx.x, slabY + 0.17, pfx.z, boxW, 0.20, 0.22, colTerra, { ...ao, yaw: pfx.yaw });
      for (const sgn of [-0.26, 0, 0.26]) {
        const pf = p(balD - 0.20, balW * 0.22 + sgn * boxW);
        mbPl.addSphere(pf.x, slabY + 0.34, pf.z, 0.12, 0.10, 0.12, 4, 6, shadeColor(colLeaf, 0.92 + 0.18 * rng()), ao);
      }
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const rng = makeRng(hashStr(entry.id));
  const styleIdx = hashStr(entry.id) % 4;

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const frontZ = halfD;
  const backZ = -halfD;

  const nFloors = parseFloors(entry, H);
  const streetName = parseStreetName(entry);

  // Open walkable entrance_main portal dimensions clamped cleanly for tiny lots
  const portalW = Number(clamp(W * 0.42, 2.4, 3.6).toFixed(2));
  const portalH = Number(Math.min(3.35, Math.max(3.2, H - 0.65)).toFixed(2));
  const vestD = Number(clamp(D * 0.52, 2.2, 5.2).toFixed(2));
  const sidewalkTopY = 0.16;
  const openX0 = -portalW * 0.5;
  const openX1 = portalW * 0.5;
  const openTopY = sidewalkTopY + portalH;
  const wt = clamp(Math.min(0.36, D * 0.08), 0.24, 0.38);

  // Ground-floor slab ceiling strictly clears entrance_main lintel
  const rawFloorH = H / nFloors;
  const groundTopY = clamp(Math.max(openTopY + 0.28, rawFloorH), openTopY + 0.26, H - 2.35);
  const upperFloors = Math.max(1, nFloors - 1);
  const upperFloorH = (H - groundTopY) / upperFloors;

  // Inner hollow vestibule dimensions guaranteed inside building footprint
  const innerVestW = Number(Math.min(portalW + 0.64, Math.max(portalW + 0.20, W - 0.48)).toFixed(2));

  // Sidewalk apron proportions scaled cleanly to keep bbox well under 3x dimensionsM
  const frontApronD = clamp(Math.min(2.6, D * 0.42), 1.4, 2.8);
  const sidePad = clamp(Math.min(0.65, W * 0.10), 0.35, 0.70);
  const rearPad = clamp(Math.min(0.34, D * 0.06), 0.18, 0.36);

  // Triangle budget window (strictly inside [min*1.12, min(max*0.85, 24000)])
  const triFloor = Math.ceil((entry.targetTris?.min ?? 7200) * 1.12);
  const triCeil = Math.floor(Math.min((entry.targetTris?.max ?? 28000) * 0.85, 24000));
  const targetMin = clamp(triFloor + 900, triFloor + 200, triCeil - 2500);
  const safeMax = triCeil - 900;

  // Strictly Zero-Blue Guadalajara Palette sanitized from queue entry
  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const wallHex = sanitizeWarmHex(pal[0], "#B8A896");
  const accentHex = sanitizeWarmHex(pal[1], "#C88A5A");
  const trimHex = sanitizeWarmHex(pal[2], "#5B4A3F");
  const uiAccentHex = sanitizeWarmHex(entry.uiAccentHex, "#D8914E");

  const colWall = hexToLinear(wallHex);
  const colAccent = hexToLinear(accentHex);
  const colDarkTrim = hexToLinear(trimHex);
  const colCantera = mixRgba(hexToLinear("#E5D6BE"), colAccent, 0.20);
  const colConcrete = mixRgba(hexToLinear("#C9C0B5"), colWall, 0.22);
  const colCurb = hexToLinear("#8B8177");
  const colTerra = mixRgba(hexToLinear("#B65736"), colAccent, 0.35);
  const colParota = hexToLinear("#7B4D2E");
  const colIron = hexToLinear("#2A2521");
  const colBronze = hexToLinear("#9A6B3F");
  const colGlass = hexToLinear("#4D3E2D");
  const colRoofWhite = hexToLinear("#EFE8DC");
  const colTank = styleIdx % 2 === 0 ? hexToLinear("#383430") : hexToLinear("#855233");
  const colSolar = hexToLinear("#463529");
  const colHvac = hexToLinear("#D5CCC0");
  const colTrunk = hexToLinear("#4D3626");
  const foliageChoices = ["#2D6A4F", "#3B7048", "#D9A434", "#C95528"];
  const colLeaf = hexToLinear(foliageChoices[hashStr(entry.id + "fol") % foliageChoices.length]);
  const colAmber = hexToLinear("#FFB74D");
  const colUiAccent = hexToLinear(uiAccentHex);

  const scene = new GltfSceneBuilder(entry.id + "_Wave17_Block");

  const matConcrete = scene.addMaterial("Banqueta_Concreto_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matWall = scene.addMaterial("Muro_Estuco_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCantera = scene.addMaterial("Cantera_Y_Moldura", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
  });
  const matTerra = scene.addMaterial("Terracota_Azotea_Y_Macetas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matWood = scene.addMaterial("Parota_Y_Carpinteria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.56,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.45, 0.36, 0.25, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matPlant = scene.addMaterial("Vegetacion_Urbana_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Luminaria_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.12],
    doubleSided: true,
  });

  const groups = {};
  const nodeMap = new Map();

  // =========================================================================
  // 1. banqueta_curb (Y = 0.0000 base, 0.16m raised beveled sidewalk + planters + bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_curb");
    groups.banqueta_curb = grp;
    const poolConc = createPrimPool(grp, matConcrete, "banq_concrete");
    const poolStone = createPrimPool(grp, matCantera, "banq_curbstone");
    const poolTerra = createPrimPool(grp, matTerra, "banq_planter_brick");
    const poolMetal = createPrimPool(grp, matMetal, "banq_bollards_lamps");
    const poolPlant = createPrimPool(grp, matPlant, "banq_flora");
    const poolWood = createPrimPool(grp, matWood, "banq_bark");
    const poolGlow = createPrimPool(grp, matGlow, "banq_tactile_glow");

    const swMinX = -halfW - sidePad;
    const swMaxX = halfW + sidePad;
    const swW = swMaxX - swMinX;
    const swMinZ = backZ - rearPad;
    const swMaxZ = frontZ + frontApronD;
    const swD = swMaxZ - swMinZ;
    const swCz = (swMinZ + swMaxZ) * 0.5;

    // Continuous 0.16m raised concrete apron grounded strictly at Y = 0.0000
    const mbC = poolConc.get(1024);
    mbC.addBox(0, 0.070, swCz, swW, 0.140, swD, colConcrete, { groundY: 0.0 });
    // Slight recessed gutter apron along +Z street edge (Y = 0.000..0.036)
    mbC.addBox(0, 0.018, swMaxZ + 0.16, swW + 0.04, 0.036, 0.34, colCurb, { groundY: 0.0 });

    // Beveled concrete top paving tiles along +Z street front (capped grid)
    const nTx = clamp(Math.round(swW / 1.8), 4, 16);
    const nTz = clamp(Math.round(frontApronD / 1.1), 2, 4);
    const tileW = swW / nTx;
    const tileD = (frontApronD - 0.18) / nTz;
    for (let ix = 0; ix < nTx; ix++) {
      for (let iz = 0; iz < nTz; iz++) {
        const tx = swMinX + (ix + 0.5) * tileW;
        const tz = frontZ + (iz + 0.5) * tileD;
        const tone = ((ix + iz) % 2 === 0) ? 1.02 : 0.95;
        mbC.addBox(tx, 0.150, tz, Math.max(0.1, tileW - 0.04), 0.020, Math.max(0.1, tileD - 0.04), shadeColor(colConcrete, tone), {
          groundY: 0.0,
        });
      }
    }
    // Side & rear border cap strips at Y = 0.140..0.160
    mbC.addBox(swMinX + sidePad * 0.5, 0.150, (swMinZ + frontZ) * 0.5, sidePad, 0.020, frontZ - swMinZ, colConcrete, { groundY: 0.0 });
    mbC.addBox(swMaxX - sidePad * 0.5, 0.150, (swMinZ + frontZ) * 0.5, sidePad, 0.020, frontZ - swMinZ, colConcrete, { groundY: 0.0 });
    mbC.addBox(0, 0.150, swMinZ + rearPad * 0.5, W, 0.020, rearPad, colConcrete, { groundY: 0.0 });

    // Beveled stone curb lip around +Z, -X, +X edges (split slightly for entry apron chamfer)
    const mbS = poolStone.get(512);
    const entryApronHalfW = portalW * 0.55;
    const leftCurbW = entryApronHalfW - swMinX;
    if (leftCurbW > 0.25) {
      mbS.addBox(swMinX + leftCurbW * 0.5, 0.132, swMaxZ - 0.09, leftCurbW, 0.056, 0.18, colCurb, { groundY: 0.0 });
    }
    const rightCurbW = swMaxX - entryApronHalfW;
    if (rightCurbW > 0.25) {
      mbS.addBox(entryApronHalfW + rightCurbW * 0.5, 0.132, swMaxZ - 0.09, rightCurbW, 0.056, 0.18, colCurb, { groundY: 0.0 });
    }
    // Recessed sloped entry apron at front of entrance_main
    const nEntryRows = 5;
    for (let k = 0; k < nEntryRows; k++) {
      const f = k / (nEntryRows - 1);
      const rz = frontZ + frontApronD * (0.28 + 0.64 * f);
      const ry = 0.152 - 0.028 * f;
      mbS.addBox(0, ry * 0.5, rz, entryApronHalfW * 1.92, ry, 0.16, shadeColor(colCantera, 0.94 + 0.06 * (k % 2)), {
        groundY: 0.0,
      });
    }
    // Tactile amber guidance strip (Zero-Blue OLED!) flush near entry curb
    const mbG = poolGlow.get(400);
    mbG.addBox(0, 0.156, swMaxZ - 0.34, Math.min(portalW * 0.92, 2.6), 0.014, 0.22, colAmber, { groundY: 0.12, aoStrength: 0.08 });
    for (let i = -3; i <= 3; i++) {
      mbG.addCylinder(i * Math.min(0.28, portalW * 0.11), 0.161, swMaxZ - 0.34, 0.032, 0.022, 0.014, 6, colUiAccent, {
        groundY: 0.15,
        capBottom: false,
      });
    }

    // Optional recessed side driveway apron on wider lots (W >= 11.5)
    if (W >= 11.5) {
      const driveX = -halfW + 1.85;
      if (Math.abs(driveX) > entryApronHalfW + 1.4) {
        mbS.addBox(driveX, 0.095, swMaxZ - 0.36, 2.4, 0.095, 0.72, shadeColor(colCurb, 0.92), { groundY: 0.0 });
        for (let k = -2; k <= 2; k++) {
          poolMetal.get(64).addBox(driveX + k * 0.44, 0.162, frontZ + 0.24, 0.24, 0.016, 0.22, colIron, { groundY: 0.15 });
        }
      }
    }

    // Off-asphalt planter pit(s) + sculpted tree/shrub clusters strictly clear of entrance_main
    const mbP = poolTerra.get(512);
    const mbW = poolWood.get(1600);
    const mbPl = poolPlant.get(3200);
    const pitZ = swMaxZ - Math.min(0.62, frontApronD * 0.36);

    if (W < 7.8) {
      // Compact corner masonry planter pits flanking outer sidewalk edge
      for (const sgn of [-1, 1]) {
        const px = sgn * (swMaxX - 0.38);
        if (Math.abs(px) < entryApronHalfW + 0.65) continue;
        mbP.addBox(px, 0.24, pitZ, 0.58, 0.16, 0.58, colTerra, { groundY: 0.16 });
        mbP.addBox(px, 0.32, pitZ, 0.64, 0.04, 0.64, shadeColor(colCantera, 0.94), { groundY: 0.28 });
        mbW.addCylinder(px, 0.30, pitZ, 0.055, 0.036, 0.68, 6, colTrunk, { groundY: 0.28 });
        for (let b = 0; b < 3; b++) {
          const ang = (Math.PI * 2 * b) / 3 + 0.4;
          mbPl.addSphere(px + Math.cos(ang) * 0.18, 1.05 + (b % 2) * 0.10, pitZ + Math.sin(ang) * 0.18, 0.24, 0.22, 0.24, 5, 7, shadeColor(colLeaf, 0.90 + b * 0.07), { groundY: 0.3 });
        }
        mbPl.addSphere(px, 1.24, pitZ, 0.28, 0.24, 0.28, 5, 7, shadeColor(colLeaf, 1.06), { groundY: 0.3 });
      }
    } else {
      const treePositions = [];
      if (W >= 22.0) {
        treePositions.push(-halfW + 1.4, -entryApronHalfW - 2.3, entryApronHalfW + 2.3, halfW - 1.4);
      } else {
        treePositions.push(-halfW + 0.95, halfW - 0.95);
      }
      const uniqueTrees = treePositions.filter((tx) => Math.abs(tx) > entryApronHalfW + 0.95);
      const treeH = clamp(H * 0.46, 3.0, 4.6);
      for (let i = 0; i < uniqueTrees.length; i++) {
        const tx = uniqueTrees[i];
        mbP.addBox(tx, 0.21, pitZ, 1.05, 0.12, 0.92, colCurb, { groundY: 0.16 });
        mbP.addBox(tx, 0.18, pitZ, 0.85, 0.06, 0.72, colDarkTrim, { groundY: 0.16 });
        const targetMb = poolPlant.get(900);
        targetMb.addTreeCluster(tx, 0.20, pitZ, 1, 0.2, treeH, colTrunk, colLeaf, {
          seed: hashStr(entry.id) + i * 97,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        });
      }
    }

    // Cast-bronze curb bollards flanking entry apron + streetlamp(s)
    const mbM = poolMetal.get(2200);
    const bolXs = [];
    for (const sgn of [-1, 1]) {
      bolXs.push(sgn * (entryApronHalfW + 0.24));
      if (W >= 14.0) bolXs.push(sgn * Math.min(halfW - 0.3, entryApronHalfW + 4.4));
    }
    const bolZ = swMaxZ - 0.28;
    for (const bx of bolXs) {
      if (Math.abs(bx) > swMaxX - 0.18) continue;
      mbM.addLathe(bx, 0.16, bolZ, [[0.10, 0], [0.095, 0.08], [0.072, 0.14], [0.072, 0.70], [0.082, 0.74], [0.052, 0.82], [0.0, 0.84]], 10, colIron, { groundY: 0.16 });
      mbG.addCylinder(bx, 0.62, bolZ, 0.076, 0.076, 0.045, 10, colAmber, { groundY: 0.6, capTop: false, capBottom: false });
    }

    // Slender pedestrian lamp post(s) positioned cleanly clear of portal
    if (W >= 8.5) {
      const lampXs = [-entryApronHalfW - 0.75, entryApronHalfW + 0.75];
      for (const lx of lampXs) {
        mbM.addLathe(lx, 0.16, swMaxZ - 0.38, [[0.16, 0], [0.14, 0.22], [0.08, 0.44], [0.06, 3.6]], 10, colIron, { groundY: 0.16 });
        mbM.addTube([[lx, 3.65, swMaxZ - 0.38], [lx, 3.92, swMaxZ - 0.62], [lx, 3.82, swMaxZ - 0.90]], 0.024, 5, colBronze, { groundY: 3.5 });
        mbG.addSphere(lx, 3.74, swMaxZ - 0.90, 0.13, 0.15, 0.13, 5, 8, colAmber, { groundY: 3.5, aoStrength: 0.04 });
      }
    } else {
      for (const sgn of [-1, 1]) {
        const lx = sgn * Math.min(swMaxX - 0.24, entryApronHalfW + 0.42);
        mbM.addLathe(lx, 0.16, frontZ + 0.32, [[0.11, 0], [0.09, 0.16], [0.055, 0.30], [0.048, 1.38]], 8, colIron, { groundY: 0.16 });
        mbG.addSphere(lx, 1.62, frontZ + 0.32, 0.10, 0.12, 0.10, 5, 7, colAmber, { groundY: 1.4, aoStrength: 0.04 });
      }
    }

    nodeMap.set("banqueta_curb", scene.addNode({ name: "banqueta_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. building_mass (Solid Y=0.000 foundation, hollow ground floor split around entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("building_mass");
    groups.building_mass = grp;
    const poolWall = createPrimPool(grp, matWall, "mass_walls");
    const poolStone = createPrimPool(grp, matCantera, "mass_plinth_trim");
    const poolTerra = createPrimPool(grp, matTerra, "mass_accent_bands");

    const mbW = poolWall.get(2000);
    const mbS = poolStone.get(1500);
    const mbT = poolTerra.get(600);

    // Foundation slab strictly resting at Y = 0.0000..0.1600
    mbS.addBox(0, 0.080, 0, W, 0.160, D, shadeColor(colDarkTrim, 0.85), { groundY: 0.0 });

    // Split +Z ground-floor street wall around open entrance_main portal [openX0, openX1] x [0.16, openTopY]
    const wallCenterZ = frontZ - wt * 0.5;
    addSplitWallZ(mbW, halfW, wallCenterZ, wt, sidewalkTopY, groundTopY, openX0, openX1, openTopY, colWall, { groundY: 0.16 });

    // Split +Z plinth / rodapie band so ZERO bar crosses doorway threshold!
    const plinthH = 0.68;
    addSplitWallZ(mbS, halfW + 0.03, frontZ + 0.015, 0.06, sidewalkTopY, sidewalkTopY + plinthH, openX0 - 0.04, openX1 + 0.04, openTopY, shadeColor(colCantera, 0.86), { groundY: 0.16 });

    // Rear solid ground-floor mass strictly BEHIND the vestibule (Z from backZ to frontZ - vestD)
    const rearCoreD = D - vestD;
    if (rearCoreD > 0.12) {
      mbW.addBox(0, sidewalkTopY + (groundTopY - sidewalkTopY) * 0.5, backZ + rearCoreD * 0.5, W, groundTopY - sidewalkTopY, rearCoreD, colWall, { groundY: 0.16 });
      mbS.addBox(0, sidewalkTopY + plinthH * 0.5, backZ - 0.015, W + 0.06, plinthH, 0.06, shadeColor(colCantera, 0.84), { groundY: 0.16 });
    }

    // Left & right solid ground-floor flank blocks strictly OUTSIDE hollow inner vestibule
    const flankW = (W - innerVestW) * 0.5;
    const flankD = Math.max(0.08, vestD - wt);
    const flankCz = frontZ - wt - flankD * 0.5;
    const gfH = groundTopY - sidewalkTopY;
    if (flankW > 0.06) {
      for (const sgn of [-1, 1]) {
        const fx = sgn * (innerVestW * 0.5 + flankW * 0.5);
        mbW.addBox(fx, sidewalkTopY + gfH * 0.5, flankCz, flankW, gfH, flankD, colWall, { groundY: 0.16 });
        mbS.addBox(sgn * (halfW + 0.015), sidewalkTopY + plinthH * 0.5, 0, 0.06, plinthH, D + 0.04, shadeColor(colCantera, 0.85), { groundY: 0.16 });
      }
    }

    // Ground-floor side plinths covering vestibule cheeks if flankW is minimal
    if (flankW <= 0.06) {
      for (const sgn of [-1, 1]) {
        mbS.addBox(sgn * (halfW + 0.015), sidewalkTopY + plinthH * 0.5, 0, 0.06, plinthH, D + 0.04, shadeColor(colCantera, 0.85), { groundY: 0.16 });
      }
    }

    // Upper floor solid volume strictly ABOVE groundTopY
    const upperH = H - groundTopY;
    mbW.addBox(0, groundTopY + upperH * 0.5, 0, W, upperH, D, colWall, { groundY: 0.16 });

    // Style-specific architectural relief & stepped massing accents on upper body
    if (styleIdx === 1 && W >= 7.0) {
      // Art Deco vertical center tower pilaster relief
      mbT.addBox(0, groundTopY + upperH * 0.5, frontZ + 0.06, Math.min(portalW + 1.2, W * 0.42), upperH - 0.12, 0.14, shadeColor(colAccent, 0.94), { groundY: groundTopY });
      mbS.addBox(0, H - 0.25, frontZ + 0.12, Math.min(portalW + 1.6, W * 0.48), 0.34, 0.24, colCantera, { groundY: H - 0.6 });
    } else if (styleIdx === 2) {
      // Minimalista Barragan bold terracotta upper volume frame
      const bandW = clamp(W * 0.32, 1.8, 5.2);
      mbT.addBox(-halfW + bandW * 0.5, groundTopY + upperH * 0.5, frontZ + 0.055, bandW, upperH, 0.11, colTerra, { groundY: groundTopY });
      mbT.addBox(halfW - bandW * 0.42, groundTopY + upperH * 0.5, backZ - 0.055, bandW * 0.84, upperH, 0.11, colAccent, { groundY: groundTopY });
    } else if (styleIdx === 0 || styleIdx === 3) {
      // Classic stepped terracotta/cantera frieze band beneath roofline
      mbT.addBox(0, H - 0.46, frontZ + 0.035, W + 0.08, 0.30, 0.08, colAccent, { groundY: H - 0.6 });
      mbT.addBox(0, H - 0.46, backZ - 0.035, W + 0.08, 0.30, 0.08, colAccent, { groundY: H - 0.6 });
    }

    // Rusticated corner stone quoins on upper body & ground corners
    const qStep = 0.54;
    const nQuoins = clamp(Math.floor((H - sidewalkTopY - 0.4) / qStep), 6, 18);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let i = 0; i < nQuoins; i++) {
          const qy = sidewalkTopY + 0.28 + i * qStep;
          if (qy > H - 0.22) break;
          const wide = i % 2 === 0;
          const qx = wide ? 0.32 : 0.20;
          const qz = wide ? 0.20 : 0.32;
          mbS.addBox(sx * (halfW - qx * 0.4 + 0.045), qy, sz * (halfD - qz * 0.4 + 0.045), qx, 0.38, qz, shadeColor(colCantera, wide ? 1.02 : 0.94), { groundY: 0.16 });
        }
      }
    }

    nodeMap.set("building_mass", scene.addNode({ name: "building_mass", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open walkable +Z portal, sculpted jambs, canopy, hollow vestibule & sconce!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    groups.entrance_main = grp;
    const poolStone = createPrimPool(grp, matCantera, "ent_stone");
    const poolWood = createPrimPool(grp, matWood, "ent_parota");
    const poolMetal = createPrimPool(grp, matMetal, "ent_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "ent_doors_glass");
    const poolGlow = createPrimPool(grp, matGlow, "ent_sconce_oled");

    const mbS = poolStone.get(2200);
    const mbW = poolWood.get(1600);
    const mbM = poolMetal.get(2200);
    const mbGl = poolGlass.get(400);
    const mbG = poolGlow.get(1000);

    // Threshold stone runner aligned with sidewalk top Y = 0.160
    mbS.addBox(0, sidewalkTopY + 0.008, frontZ + 0.20, portalW + 0.56, 0.016, 0.72, colCantera, { groundY: 0.16 });

    // Sculpted stone jamb piers strictly OUTSIDE clear opening [openX0, openX1]
    for (const sgn of [-1, 1]) {
      const jx = sgn * (portalW * 0.5 + 0.17);
      mbS.addBox(jx, sidewalkTopY + portalH * 0.5, frontZ + 0.08, 0.34, portalH, 0.42, colCantera, { groundY: 0.16 });
      mbS.addBox(jx, sidewalkTopY + 0.22, frontZ + 0.14, 0.42, 0.44, 0.50, shadeColor(colCantera, 0.88), { groundY: 0.16 });
      mbS.addBox(jx, openTopY - 0.10, frontZ + 0.15, 0.44, 0.20, 0.52, shadeColor(colCantera, 1.05), { groundY: openTopY - 0.3 });
      // Fluted colonial/neo-tapatia engaged colonnette on jamb exterior
      if (styleIdx === 0 || styleIdx === 3) {
        mbS.addCylinder(sgn * (portalW * 0.5 + 0.22), sidewalkTopY + 0.44, frontZ + 0.29, 0.115, 0.105, portalH - 0.64, 14, colCantera, {
          flutes: 8,
          fluteDepth: 0.07,
          rings: 2,
          groundY: 0.16,
        });
      }
      // Swung-open pivot door leaf parked flush flat against interior vestibule jamb
      const dx = sgn * (portalW * 0.5 - 0.04);
      const leafD = Math.min(1.05, vestD * 0.42);
      mbGl.addBox(dx, sidewalkTopY + portalH * 0.48, frontZ - wt - leafD * 0.5, 0.045, portalH - 0.14, leafD, colGlass, { groundY: 0.16 });
      mbM.addBox(dx, sidewalkTopY + portalH * 0.48, frontZ - wt - leafD, 0.06, portalH - 0.10, 0.06, colBronze, { groundY: 0.16 });
      mbM.addCylinder(dx - sgn * 0.055, sidewalkTopY + 0.90, frontZ - wt - leafD * 0.72, 0.015, 0.015, 0.85, 6, colBronze, { groundY: 0.8 });

      // Exterior warm-amber wall sconce flanking doorway outside opening
      const sx = sgn * (portalW * 0.5 + 0.46);
      if (Math.abs(sx) < halfW - 0.14) {
        mbM.addBox(sx, sidewalkTopY + 2.24, frontZ + 0.08, 0.14, 0.28, 0.12, colBronze, { groundY: 2.0 });
        mbG.addSphere(sx, sidewalkTopY + 2.24, frontZ + 0.17, 0.085, 0.12, 0.085, 5, 7, colAmber, { groundY: 2.0, aoStrength: 0.04 });
      }
    }

    // Lintel beam + cantilevered bronze/parota marquee canopy strictly ABOVE openTopY
    const canopyW = Math.min(W - 0.2, portalW + 1.15);
    const canopyD = clamp(Math.min(1.35, frontApronD * 0.62), 0.78, 1.35);
    const lintelY = openTopY + 0.13;
    mbS.addBox(0, lintelY, frontZ + 0.08, canopyW + 0.12, 0.24, 0.44, colCantera, { groundY: openTopY });
    mbM.addBox(0, openTopY + 0.22, frontZ + canopyD * 0.5, canopyW, 0.14, canopyD, colIron, { groundY: openTopY });
    mbW.addBox(0, openTopY + 0.31, frontZ + canopyD * 0.5, canopyW + 0.08, 0.08, canopyD + 0.06, colParota, { groundY: openTopY });

    // Timber soffit slats beneath canopy (still strictly above openTopY!)
    const nSlats = clamp(Math.round(canopyW / 0.28), 7, 15);
    for (let s = 0; s < nSlats; s++) {
      const sx = -canopyW * 0.44 + (s / (nSlats - 1)) * (canopyW * 0.88);
      mbW.addBox(sx, openTopY + 0.135, frontZ + canopyD * 0.52, 0.09, 0.036, canopyD - 0.14, shadeColor(colParota, 1.14), { groundY: openTopY });
    }
    // Warm amber OLED backlit address fascia strip on front edge of canopy
    mbM.addBox(0, openTopY + 0.34, frontZ + canopyD + 0.03, Math.min(canopyW * 0.65, 2.2), 0.20, 0.06, colIron, { groundY: openTopY });
    mbG.addBox(0, openTopY + 0.34, frontZ + canopyD + 0.065, Math.min(canopyW * 0.58, 1.96), 0.11, 0.024, colUiAccent, { groundY: openTopY, aoStrength: 0.03 });

    // Optional decorative arch pediment strictly above canopy for colonial/neo-tapatia
    if ((styleIdx === 0 || styleIdx === 3) && H >= openTopY + 1.4) {
      mbS.addArch(0, openTopY + 0.34, frontZ + 0.12, Math.min(portalW * 0.88, 2.6), 0.72, 0.24, 0.18, 12, colAccent, {
        spandrel: false,
        keystone: true,
        groundY: openTopY + 0.3,
      });
    }

    // Hollow Walkable Vestibule Interior (X: [-innerVestW/2, +innerVestW/2], Z: [frontZ - vestD, frontZ - wt])
    const vBackZ = frontZ - vestD;
    const vFrontZ = frontZ - wt;
    const vLen = Math.max(1.2, vFrontZ - vBackZ);
    const vCz = (vBackZ + vFrontZ) * 0.5;
    const vH = openTopY - sidewalkTopY;

    // Interior checkered cantera/terracotta lobby floor
    const fxN = clamp(Math.round(innerVestW / 0.75), 3, 6);
    const fzN = clamp(Math.round(vLen / 0.75), 3, 7);
    const ftw = innerVestW / fxN;
    const ftd = vLen / fzN;
    for (let ix = 0; ix < fxN; ix++) {
      for (let iz = 0; iz < fzN; iz++) {
        const tx = -innerVestW * 0.5 + (ix + 0.5) * ftw;
        const tz = vBackZ + (iz + 0.5) * ftd;
        const col = ((ix + iz) % 2 === 0) ? colCantera : shadeColor(colTerra, 0.86);
        mbS.addBox(tx, sidewalkTopY + 0.008, tz, ftw - 0.015, 0.016, ftd - 0.015, col, { groundY: 0.16 });
      }
    }

    // Interior side walls (wainscoted parota lower + cantera upper) & rear feature wall
    const wThick = 0.08;
    for (const sgn of [-1, 1]) {
      const wx = sgn * (innerVestW * 0.5 - wThick * 0.5);
      mbW.addBox(wx, sidewalkTopY + 0.58, vCz, wThick, 1.16, vLen, colParota, { groundY: 0.16 });
      mbS.addBox(wx, sidewalkTopY + 1.16 + (vH - 1.16) * 0.5, vCz, wThick, Math.max(0.2, vH - 1.16), vLen, colCantera, { groundY: 0.16 });

      // Interior warm-amber sconce mounted safely high on side wall
      const scX = sgn * (innerVestW * 0.5 - 0.14);
      mbM.addBox(scX, sidewalkTopY + 2.32, vCz, 0.10, 0.24, 0.14, colBronze, { groundY: 2.0 });
      mbG.addSphere(scX - sgn * 0.06, sidewalkTopY + 2.32, vCz, 0.075, 0.10, 0.075, 5, 7, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    }
    mbW.addBox(0, sidewalkTopY + vH * 0.5, vBackZ + 0.05, innerVestW, vH, 0.10, colParota, { groundY: 0.16 });
    mbG.addBox(0, sidewalkTopY + 2.52, vBackZ + 0.12, Math.min(innerVestW * 0.68, 2.2), 0.10, 0.036, colAmber, { groundY: 2.4, aoStrength: 0.03 });
    if (innerVestW >= 2.75) {
      mbM.addBox(0, sidewalkTopY + 1.25, vBackZ + 0.12, 1.12, 2.15, 0.055, colBronze, { groundY: 0.16 });
      mbM.addBox(0, sidewalkTopY + 1.25, vBackZ + 0.155, 0.96, 1.98, 0.025, colIron, { groundY: 0.16 });
    }

    // Interior ribbed ceiling & warm recessed OLED ring light
    mbW.addBox(0, openTopY + 0.06, vCz, innerVestW, 0.10, vLen, colParota, { groundY: openTopY });
    mbG.addRing(0, openTopY - 0.04, vCz, 0.34, 0.42, 0.045, 16, colAmber, { groundY: openTopY - 0.1, aoStrength: 0.03 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_windows (Recessed windows, muntins, sills, pilasters, cornices & herreria balconies)
  // =========================================================================
  const facadePools = {};
  {
    const grp = scene.createMeshGroup("facade_windows");
    groups.facade_windows = grp;
    const poolStone = createPrimPool(grp, matCantera, "win_stone");
    const poolTrim = createPrimPool(grp, matWall, "win_trim");
    const poolMetal = createPrimPool(grp, matMetal, "win_herreria");
    const poolWood = createPrimPool(grp, matWood, "win_louvers");
    const poolTerra = createPrimPool(grp, matTerra, "win_planters");
    const poolGlass = createPrimPool(grp, matGlass, "win_glass");
    const poolGlow = createPrimPool(grp, matGlow, "win_glow");
    const poolPlant = createPrimPool(grp, matPlant, "win_foliage");

    facadePools.stone = poolStone;
    facadePools.metal = poolMetal;
    facadePools.terra = poolTerra;
    facadePools.glass = poolGlass;
    facadePools.wood = poolWood;
    facadePools.glow = poolGlow;
    facadePools.plant = poolPlant;

    const wPools = { stone: poolStone, metal: poolMetal, wood: poolWood, glass: poolGlass, glow: poolGlow, plant: poolPlant };
    const winArgsBase = {
      styleIdx,
      colTrim: shadeColor(colWall, 0.90),
      colStone: colCantera,
      colIron: colIron,
      colBronze,
      colWood: colParota,
      colTerra,
      colLeaf,
      colGlass,
      colGlow: colAmber,
      rng,
    };

    // Horizontal floor stringcourses (strictly starting at groundTopY, never crossing doorway!)
    const mbSt = poolStone.get(1200);
    for (let f = 1; f < nFloors; f++) {
      const sy = groundTopY + (f - 1) * upperFloorH;
      mbSt.addCorniceProfile(0, sy - 0.10, 0, 0, 0.18, null, colCantera, {
        wrapRect: [W + 0.08, D + 0.08],
        height: 0.22,
        groundY: sy,
      });
    }
    // Roofline crowning entablature cornice wrapping all 4 sides
    mbSt.addCorniceProfile(0, H - 0.34, 0, 0, 0.34, null, colCantera, {
      wrapRect: [W + 0.12, D + 0.12],
      height: 0.36,
      groundY: H - 0.4,
    });

    // Vertical pilasters dividing +Z ground floor outside entrance_main & corner wraps
    const mbTr = poolTrim.get(600);
    for (const sgn of [-1, 1]) {
      const px = sgn * (halfW - 0.24);
      if (Math.abs(px) > openX1 + 0.32) {
        mbTr.addBox(px, sidewalkTopY + (H - sidewalkTopY) * 0.5, frontZ + 0.055, 0.34, H - sidewalkTopY - 0.36, 0.11, shadeColor(colCantera, 0.96), { groundY: 0.16 });
      }
      mbTr.addBox(px, sidewalkTopY + (H - sidewalkTopY) * 0.5, backZ - 0.055, 0.34, H - sidewalkTopY - 0.36, 0.11, shadeColor(colCantera, 0.94), { groundY: 0.16 });
    }

    // Ground-floor flanking windows on +Z (strictly clear of entrance_main!)
    const sideBaySpan = halfW - (openX1 + 0.38);
    if (sideBaySpan >= 1.25) {
      const nSideGf = clamp(Math.floor(sideBaySpan / 3.4), 1, 2);
      const gfWinW = clamp(sideBaySpan / nSideGf * 0.56, 0.92, 2.05);
      const gfWinH = Math.min(2.15, groundTopY - sidewalkTopY - 1.15);
      if (gfWinH >= 1.1) {
        for (const sgn of [-1, 1]) {
          for (let i = 0; i < nSideGf; i++) {
            const u = sgn * (openX1 + 0.42 + ((i + 0.5) / nSideGf) * sideBaySpan);
            addWindowUnit(wPools, {
              ...winArgsBase, side: "+Z", halfW, halfD, u,
              yBottom: sidewalkTopY + 0.88, winW: gfWinW, winH: gfWinH,
              hasBalcony: false, hasFlowerBox: false, hasLouvers: styleIdx === 2,
              lit: rng() < 0.45, groundY: 0.16,
            });
          }
        }
      }
    }

    // Upper-floor +Z street facade windows & wrought-iron balconies
    const nFrontUp = clamp(Math.floor((W - 1.1) / 3.1), 1, 6);
    const fPitch = (W - 0.9) / nFrontUp;
    const fWinW = clamp(fPitch * 0.48, 0.95, 2.15);
    for (let f = 1; f < nFloors; f++) {
      const fBase = groundTopY + (f - 1) * upperFloorH;
      const wH = clamp(upperFloorH - 1.28, 1.45, 2.25);
      const yBot = fBase + 0.56;
      for (let i = 0; i < nFrontUp; i++) {
        const u = -((W - 0.9) * 0.5) + (i + 0.5) * fPitch;
        addWindowUnit(wPools, {
          ...winArgsBase, side: "+Z", halfW, halfD, u,
          yBottom: yBot, winW: fWinW, winH: wH,
          hasBalcony: true,
          hasFlowerBox: (i + f) % 2 === 0,
          hasLouvers: styleIdx === 2 || (styleIdx === 1 && i % 2 === 1),
          lit: rng() < 0.42, groundY: fBase,
        });
      }
    }

    // -Z rear facade fenestration across all floors
    const nRear = clamp(Math.floor((W - 1.1) / 3.5), 1, 5);
    const rPitch = (W - 1.0) / nRear;
    const rWinW = clamp(rPitch * 0.44, 0.90, 1.95);
    for (let f = 0; f < nFloors; f++) {
      const fBase = f === 0 ? sidewalkTopY : groundTopY + (f - 1) * upperFloorH;
      const fH = f === 0 ? groundTopY - sidewalkTopY : upperFloorH;
      const wH = clamp(fH - 1.35, 1.25, 2.05);
      const yBot = fBase + (f === 0 ? 0.95 : 0.72);
      for (let i = 0; i < nRear; i++) {
        const u = -((W - 1.0) * 0.5) + (i + 0.5) * rPitch;
        addWindowUnit(wPools, {
          ...winArgsBase, side: "-Z", halfW, halfD, u,
          yBottom: yBot, winW: rWinW, winH: wH,
          hasBalcony: f > 0 && i % 2 === 0,
          hasFlowerBox: false,
          hasLouvers: styleIdx === 2 && f > 0,
          lit: rng() < 0.30, groundY: fBase,
        });
      }
    }

    // -X & +X side facade fenestration (when depth permits)
    if (D >= 5.2) {
      const nSide = clamp(Math.floor((D - 1.3) / 3.7), 1, 4);
      const sPitch = (D - 1.2) / nSide;
      const sWinW = clamp(sPitch * 0.42, 0.85, 1.80);
      for (const side of ["-X", "+X"]) {
        for (let f = 0; f < nFloors; f++) {
          const fBase = f === 0 ? sidewalkTopY : groundTopY + (f - 1) * upperFloorH;
          const fH = f === 0 ? groundTopY - sidewalkTopY : upperFloorH;
          const wH = clamp(fH - 1.35, 1.20, 1.95);
          const yBot = fBase + (f === 0 ? 1.02 : 0.74);
          for (let i = 0; i < nSide; i++) {
            const u = -((D - 1.2) * 0.5) + (i + 0.5) * sPitch;
            addWindowUnit(wPools, {
              ...winArgsBase, side, halfW, halfD, u,
              yBottom: yBot, winW: sWinW, winH: wH,
              hasBalcony: f > 0 && D >= 8.5 && i % 2 === 1,
              hasFlowerBox: false,
              hasLouvers: styleIdx === 2 && f > 0,
              lit: rng() < 0.28, groundY: fBase,
            });
          }
        }
      }
    }

    // Vertical parota brise-soleil screen fins on modern styles (upper floors only!)
    if ((styleIdx === 1 || styleIdx === 2) && W >= 7.5) {
      const mbFn = poolWood.get(1200);
      const finX0 = halfW * 0.42;
      const finX1 = halfW - 0.55;
      const nFins = clamp(Math.floor((finX1 - finX0) / 0.42), 3, 8);
      for (let i = 0; i < nFins; i++) {
        const fx = finX0 + (i / Math.max(1, nFins - 1)) * (finX1 - finX0);
        mbFn.addBox(fx, groundTopY + (H - groundTopY) * 0.5, frontZ + 0.14, 0.06, H - groundTopY - 0.55, 0.18, shadeColor(colParota, 1.05), { groundY: groundTopY });
      }
    }

    nodeMap.set("facade_windows", scene.addNode({ name: "facade_windows", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_roof (Waterproof slab, stepped parapet, bulkhead, tinaco, solar heater, HVAC)
  // =========================================================================
  const roofPools = {};
  {
    const grp = scene.createMeshGroup("azotea_roof");
    groups.azotea_roof = grp;
    const poolSlab = createPrimPool(grp, styleIdx % 2 === 0 ? matTerra : matConcrete, "roof_slab");
    const poolWall = createPrimPool(grp, matWall, "roof_parapet");
    const poolStone = createPrimPool(grp, matCantera, "roof_coping");
    const poolMetal = createPrimPool(grp, matMetal, "roof_mech");
    const poolWood = createPrimPool(grp, matWood, "roof_pergola");
    const poolTerra = createPrimPool(grp, matTerra, "roof_terracotta");
    const poolGlow = createPrimPool(grp, matGlow, "roof_beacon");

    roofPools.slab = poolSlab;
    roofPools.stone = poolStone;
    roofPools.terra = poolTerra;
    roofPools.metal = poolMetal;

    const pThick = 0.24;
    const pH = clamp(0.86 + styleIdx * 0.08, 0.86, 1.12);
    const slabCol = styleIdx % 2 === 0 ? shadeColor(colTerra, 0.90) : colRoofWhite;

    const mbSl = poolSlab.get(400);
    const mbP = poolWall.get(800);
    const mbS = poolStone.get(1000);
    const mbM = poolMetal.get(3200);
    const mbW = poolWood.get(1200);
    const mbT = poolTerra.get(600);
    const mbG = poolGlow.get(160);

    // Waterproof rooftop deck slab seated flush at Y = H
    mbSl.addBox(0, H + 0.06, 0, W - pThick * 1.4, 0.12, D - pThick * 1.4, slabCol, { groundY: H });

    // 4-sided perimeter parapet wall + overhanging cantera coping
    mbP.addBox(0, H + pH * 0.5, halfD - pThick * 0.5, W, pH, pThick, colWall, { groundY: H });
    mbP.addBox(0, H + pH * 0.5, -halfD + pThick * 0.5, W, pH, pThick, colWall, { groundY: H });
    mbP.addBox(-halfW + pThick * 0.5, H + pH * 0.5, 0, pThick, pH, D - pThick * 2, colWall, { groundY: H });
    mbP.addBox(halfW - pThick * 0.5, H + pH * 0.5, 0, pThick, pH, D - pThick * 2, colWall, { groundY: H });

    mbS.addBox(0, H + pH + 0.04, halfD - pThick * 0.5, W + 0.10, 0.08, pThick + 0.10, colCantera, { groundY: H });
    mbS.addBox(0, H + pH + 0.04, -halfD + pThick * 0.5, W + 0.10, 0.08, pThick + 0.10, colCantera, { groundY: H });
    mbS.addBox(-halfW + pThick * 0.5, H + pH + 0.04, 0, pThick + 0.10, 0.08, D + 0.04, colCantera, { groundY: H });
    mbS.addBox(halfW - pThick * 0.5, H + pH + 0.04, 0, pThick + 0.10, 0.08, D + 0.04, colCantera, { groundY: H });

    // Stepped street-front crown crest on parapet
    const crestW = clamp(W * 0.44, 1.8, 7.2);
    mbP.addBox(0, H + pH + 0.22, halfD - pThick * 0.5, crestW, 0.36, pThick, shadeColor(colAccent, 0.96), { groundY: H + pH });
    mbS.addBox(0, H + pH + 0.43, halfD - pThick * 0.5, crestW + 0.14, 0.07, pThick + 0.10, colCantera, { groundY: H + pH });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbS.addBox(sx * (halfW - pThick * 0.5), H + pH + 0.16, sz * (halfD - pThick * 0.5), 0.38, 0.24, 0.38, colCantera, { groundY: H + pH });
      }
    }

    // Clear usable rooftop zone inside parapets
    const inW = Math.max(2.6, W - pThick * 2 - 0.32);
    const inD = Math.max(2.6, D - pThick * 2 - 0.32);
    const deckY = H + 0.12;

    // 1) Stair bulkhead (rear-left quadrant)
    const bhW = clamp(inW * 0.36, 1.38, 2.75);
    const bhD = clamp(inD * 0.36, 1.38, 2.55);
    const bhH = 1.98;
    const bhX = -inW * 0.5 + bhW * 0.5 + 0.12;
    const bhZ = -inD * 0.5 + bhD * 0.5 + 0.12;
    mbP.addBox(bhX, deckY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(colWall, 0.94), { groundY: deckY });
    mbS.addBox(bhX, deckY + bhH + 0.05, bhZ, bhW + 0.18, 0.10, bhD + 0.18, colCantera, { groundY: deckY + bhH });
    // Bulkhead steel service door + warm amber porch light
    mbM.addBox(bhX, deckY + 0.92, bhZ + bhD * 0.5 + 0.025, Math.min(0.86, bhW * 0.55), 1.80, 0.05, colIron, { groundY: deckY });
    mbG.addSphere(bhX + Math.min(0.54, bhW * 0.36), deckY + 1.66, bhZ + bhD * 0.5 + 0.10, 0.07, 0.085, 0.07, 5, 6, colAmber, { groundY: deckY + 1.5, aoStrength: 0.04 });

    // Optional pitched barrel-tile cap on bulkhead for colonial style
    if (styleIdx === 0) {
      mbT.addPitchedTileRoof(bhX, deckY + bhH + 0.08, bhZ, bhW, 0.42, bhD, colTerra, {
        overhang: 0.18,
        tilePitch: 0.38,
        maxCourses: 10,
        groundY: deckY + bhH,
      });
    }

    // 2) Lathed tinaco water tank on braced steel stand (rear-right quadrant)
    const tx = inW * 0.5 - Math.min(0.88, inW * 0.24);
    const tz = -inD * 0.5 + Math.min(0.88, inD * 0.24);
    const standH = 0.78;
    const tRad = clamp(Math.min(inW, inD) * 0.13, 0.38, 0.54);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbM.addBox(tx + sx * tRad * 0.68, deckY + standH * 0.5, tz + sz * tRad * 0.68, 0.055, standH, 0.055, colIron, { groundY: deckY });
      }
    }
    mbM.addBox(tx, deckY + standH, tz, tRad * 1.55, 0.05, tRad * 1.55, colIron, { groundY: deckY + standH });
    mbM.addCylinder(tx + tRad * 0.55, deckY, tz, 0.025, 0.025, standH + 0.25, 6, colBronze, { groundY: deckY });
    mbM.addLathe(tx, deckY + standH + 0.02, tz, [
      [0.0, 0.0], [tRad * 0.96, 0.0], [tRad, 0.06], [tRad, 0.30], [tRad * 0.94, 0.36],
      [tRad, 0.42], [tRad, 0.76], [tRad * 0.94, 0.82], [tRad, 0.88], [tRad * 0.94, 1.06],
      [tRad * 0.44, 1.24], [tRad * 0.44, 1.32], [tRad * 0.50, 1.34], [0.0, 1.38],
    ], 14, colTank, { groundY: deckY + standH });

    // 3) Warm-bronze/charcoal Solar Water Heater (front-left quadrant, ZERO cool blue!)
    const sx = -inW * 0.5 + Math.min(0.95, inW * 0.26);
    const sz = inD * 0.5 - Math.min(0.82, inD * 0.24);
    const shW = clamp(inW * 0.34, 1.08, 1.72);
    const nTubes = clamp(Math.round(shW / 0.145), 7, 11);
    // Horizontal insulated header tank (tilted rack facing +Z south sun)
    mbM.addBox(sx - shW * 0.42, deckY + 0.46, sz - 0.34, 0.05, 0.92, 0.05, colIron, { groundY: deckY });
    mbM.addBox(sx + shW * 0.42, deckY + 0.46, sz - 0.34, 0.05, 0.92, 0.05, colIron, { groundY: deckY });
    mbM.addBox(sx - shW * 0.42, deckY + 0.18, sz + 0.32, 0.05, 0.36, 0.05, colIron, { groundY: deckY });
    mbM.addBox(sx + shW * 0.42, deckY + 0.18, sz + 0.32, 0.05, 0.36, 0.05, colIron, { groundY: deckY });
    mbM.addTube([[sx - shW * 0.50, deckY + 0.92, sz - 0.34], [sx + shW * 0.50, deckY + 0.92, sz - 0.34]], 0.17, 10, colBronze, { groundY: deckY + 0.7 });
    mbM.addBox(sx, deckY + 0.34, sz + 0.32, shW + 0.04, 0.06, 0.08, colIron, { groundY: deckY + 0.3 });
    for (let i = 0; i < nTubes; i++) {
      const txTube = sx - shW * 0.44 + (i / Math.max(1, nTubes - 1)) * (shW * 0.88);
      mbM.addTube([[txTube, deckY + 0.37, sz + 0.32], [txTube, deckY + 0.86, sz - 0.28]], 0.036, 6, colSolar, { groundY: deckY + 0.3 });
    }

    // 4) Screened HVAC condenser unit (front-right quadrant)
    const hx = inW * 0.5 - Math.min(0.84, inW * 0.23);
    const hz = inD * 0.5 - Math.min(0.76, inD * 0.22);
    mbM.addBox(hx, deckY + 0.38, hz, 0.94, 0.76, 0.64, colHvac, { groundY: deckY });
    mbM.addBox(hx, deckY + 0.40, hz + 0.33, 0.80, 0.60, 0.04, colIron, { groundY: deckY });
    mbM.addRing(hx, deckY + 0.76, hz, 0.16, 0.24, 0.045, 12, colIron, { groundY: deckY + 0.7 });
    mbM.addCylinder(hx, deckY + 0.77, hz, 0.045, 0.045, 0.06, 8, colBronze, { groundY: deckY + 0.7 });
    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) * 0.5;
      mbM.addBox(hx + Math.cos(ang) * 0.10, deckY + 0.785, hz + Math.sin(ang) * 0.10, 0.15, 0.018, 0.045, colBronze, { yaw: -ang, groundY: deckY + 0.7 });
    }
    mbM.addTube([[hx - 0.48, deckY + 0.25, hz], [hx - 0.68, deckY + 0.25, hz], [hx - 0.68, deckY + 0.05, hz]], 0.024, 5, colBronze, { groundY: deckY });

    // 5) Optional parota terrace pergola on spacious azoteas (W >= 8.5 && D >= 8.5)
    if (W >= 8.5 && D >= 8.5) {
      const pW = clamp(inW * 0.34, 2.2, 4.4);
      const pD = clamp(inD * 0.30, 2.0, 3.8);
      const pz = 0.05;
      for (const sxP of [-1, 1]) {
        for (const szP of [-1, 1]) {
          mbW.addBox(sxP * pW * 0.46, deckY + 1.15, pz + szP * pD * 0.46, 0.14, 2.30, 0.14, colParota, { groundY: deckY });
        }
        mbW.addBox(sxP * pW * 0.46, deckY + 2.34, pz, 0.16, 0.14, pD + 0.28, shadeColor(colParota, 0.92), { groundY: deckY + 2.2 });
      }
      const nRafters = clamp(Math.round(pD / 0.36), 6, 11);
      for (let r = 0; r < nRafters; r++) {
        const rz = pz - pD * 0.46 + (r / (nRafters - 1)) * (pD * 0.92);
        mbW.addBox(0, deckY + 2.44, rz, pW + 0.36, 0.09, 0.08, shadeColor(colParota, 1.10), { groundY: deckY + 2.3 });
      }
    }

    nodeMap.set("azotea_roof", scene.addNode({ name: "azotea_roof", mesh: grp.index }));
  }

  // =========================================================================
  // Deterministic Architectural Enrichment Pass (ensures rich detail inside tri budget!)
  // =========================================================================
  const countTris = () => {
    let total = 0;
    for (const grp of scene.meshGroups) {
      for (const mb of grp.primitives) {
        total += mb.triangleCount;
      }
    }
    return total;
  };

  // Pass A: Roofline cornice dentils wrapping all 4 sides (classic Guadalajara masonry rhythm)
  if (countTris() < targetMin) {
    const mbD = facadePools.stone.get(3200);
    const maxDentX = clamp(Math.floor(W / 0.32), 14, 48);
    const maxDentZ = clamp(Math.floor(D / 0.32), 14, 48);
    for (const sz of [-1, 1]) {
      for (let i = 0; i < maxDentX && countTris() < safeMax; i++) {
        const dx = -halfW + 0.20 + (i / Math.max(1, maxDentX - 1)) * (W - 0.40);
        mbD.addBox(dx, H - 0.42, sz * (halfD + 0.14), 0.12, 0.14, 0.14, shadeColor(colCantera, i % 2 === 0 ? 1.04 : 0.94), { groundY: H - 0.5 });
      }
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < maxDentZ && countTris() < safeMax; i++) {
        const dz = -halfD + 0.20 + (i / Math.max(1, maxDentZ - 1)) * (D - 0.40);
        mbD.addBox(sx * (halfW + 0.14), H - 0.42, dz, 0.14, 0.14, 0.12, shadeColor(colCantera, i % 2 === 0 ? 1.04 : 0.94), { groundY: H - 0.5 });
      }
    }
  }

  // Pass B: Second-story stringcourse dentils + terracotta roof waterproof ribs
  if (countTris() < targetMin) {
    const mbS = facadePools.stone.get(2800);
    const nFx = clamp(Math.floor(W / 0.38), 10, 40);
    const nFz = clamp(Math.floor(D / 0.38), 10, 40);
    for (let f = 1; f < nFloors && countTris() < safeMax; f++) {
      const sy = groundTopY + (f - 1) * upperFloorH - 0.18;
      for (const sz of [-1, 1]) {
        for (let i = 0; i < nFx && countTris() < safeMax; i++) {
          const dx = -halfW + 0.24 + (i / Math.max(1, nFx - 1)) * (W - 0.48);
          mbS.addBox(dx, sy, sz * (halfD + 0.09), 0.10, 0.09, 0.10, shadeColor(colCantera, 0.96), { groundY: sy - 0.1 });
        }
      }
      for (const sx of [-1, 1]) {
        for (let i = 0; i < nFz && countTris() < safeMax; i++) {
          const dz = -halfD + 0.24 + (i / Math.max(1, nFz - 1)) * (D - 0.48);
          mbS.addBox(sx * (halfW + 0.09), sy, dz, 0.10, 0.09, 0.10, shadeColor(colCantera, 0.96), { groundY: sy - 0.1 });
        }
      }
    }
  }

  // Pass C: Azotea parapet celosia terracotta ventilation blocks & membrane seam ribs
  if (countTris() < targetMin) {
    const mbT = roofPools.terra.get(3200);
    const nCelX = clamp(Math.floor(W / 0.42), 10, 32);
    const nCelZ = clamp(Math.floor(D / 0.42), 10, 32);
    const celY = H + 0.56;
    for (const sz of [-1, 1]) {
      for (let i = 0; i < nCelX && countTris() < safeMax; i++) {
        const cx = -halfW + 0.34 + (i / Math.max(1, nCelX - 1)) * (W - 0.68);
        mbT.addBox(cx, celY, sz * (halfD + 0.02), 0.22, 0.18, 0.06, shadeColor(colTerra, i % 2 === 0 ? 1.02 : 0.92), { groundY: H });
      }
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < nCelZ && countTris() < safeMax; i++) {
        const cz = -halfD + 0.34 + (i / Math.max(1, nCelZ - 1)) * (D - 0.68);
        mbT.addBox(sx * (halfW + 0.02), celY, cz, 0.06, 0.18, 0.22, shadeColor(colTerra, i % 2 === 0 ? 1.02 : 0.92), { groundY: H });
      }
    }

    const mbSl = roofPools.slab.get(1600);
    const nSeams = clamp(Math.round((W - 0.8) / 0.45), 8, 32);
    for (let i = 0; i < nSeams && countTris() < safeMax; i++) {
      const rx = -halfW + 0.45 + (i / Math.max(1, nSeams - 1)) * (W - 0.90);
      mbSl.addBox(rx, H + 0.132, 0, 0.045, 0.028, Math.max(1.2, D - 0.80), shadeColor(colDarkTrim, 0.95), { groundY: H });
    }
  }

  // Pass D: Fine wrought-iron rosette frieze on canopy/roof parapet for very small footprints
  let roundIdx = 0;
  while (countTris() < targetMin && roundIdx < 10 && countTris() < safeMax) {
    const mbR = roofPools.metal.get(1600);
    const nPins = 18;
    const py = H + 0.94 + roundIdx * 0.0;
    for (let i = 0; i < nPins && countTris() < safeMax; i++) {
      const px = -halfW + 0.32 + (i / (nPins - 1)) * (W - 0.64);
      const pz = (roundIdx % 2 === 0 ? 1 : -1) * (halfD - 0.06);
      const zOff = Math.floor(roundIdx / 2) * 0.045 * (roundIdx % 2 === 0 ? 1 : -1);
      mbR.addBox(px, py - (roundIdx % 3) * 0.14, pz + zOff, 0.075, 0.075, 0.04, colBronze, { groundY: H });
    }
    const mbSt = facadePools.stone.get(1600);
    const nBoss = 18;
    for (let i = 0; i < nBoss && countTris() < safeMax; i++) {
      const bx = -halfW + 0.30 + (i / (nBoss - 1)) * (W - 0.60);
      const by = H - 0.66 - roundIdx * 0.24;
      if (by < groundTopY + 0.45) break;
      mbSt.addBox(bx, by, halfD + 0.032, 0.10, 0.09, 0.045, shadeColor(colCantera, 1.0 - (i % 2) * 0.06), { groundY: by - 0.1 });
      mbSt.addBox(bx, by, -halfD - 0.032, 0.10, 0.09, 0.045, shadeColor(colCantera, 1.0 - (i % 2) * 0.06), { groundY: by - 0.1 });
    }
    roundIdx++;
  }

  // Assemble scene root with exact required child part nodes
  const reqParts = Array.isArray(entry.requiredParts) ? entry.requiredParts : [
    "banqueta_curb", "building_mass", "facade_windows", "entrance_main", "azotea_roof",
  ];
  const partNodeIds = reqParts.map((partName) => {
    const nid = nodeMap.get(partName);
    if (nid === undefined) throw new Error("Missing built part node: " + partName);
    return nid;
  });
  const rootName = entry.id + "_Root";
  scene.addNode({
    name: rootName,
    children: partNodeIds,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
    isRoot: true,
  });

  const stats = scene.writeGlb(outGlb);
  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex,
    parts: [rootName, ...reqParts],
    entrances: [
      {
        id: "entrance_main",
        streetName,
        side: "+Z",
        localX: 0,
        localZ: frontZ,
        widthM: portalW,
        heightM: portalH,
        hollowDepthM: vestD,
      },
    ],
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}

buildShard();
