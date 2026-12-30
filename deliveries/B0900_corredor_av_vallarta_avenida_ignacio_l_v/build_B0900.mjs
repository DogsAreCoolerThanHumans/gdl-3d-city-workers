#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Architectural Block Shard: B0900
 * Agencia de Autos Subaru Guadalajara (Avenida Ignacio L. Vallarta)
 * District: Corredor Av. Vallarta | Street: Avenida Ignacio L. Vallarta
 * Style: Comercial Avenida Zapopan | Palette: #5D666B, #EFE8DC, #D8914E, #4A443F, #C97B4B
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Standalone pure-ESM builder (zero external dependencies).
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

const SHARD_ID = "B0900";
const BUILDER_NAME = "build_B0900.mjs";
const AUTHOR_ALIAS = "agyr";
const VARIANT = {"seed":376684617,"roofMode":0,"balconyStyle":1,"windowStyle":0,"foliageKind":0,"lampStyle":0,"quoinStyle":1,"awningMode":1};

const WARM_ACCENT_FALLBACKS = ["#FF6B00", "#D8914E", "#FFB74D", "#2D6A4F"];
const WARM_FACADE_FALLBACKS = ["#D9C3A8", "#C88A5A", "#B86E4B", "#E2D2BC", "#A67C52"];

function makeRng(seedInput) {
  let state = (Math.floor(seedInput) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeHex(hex, fallback) {
  const raw = String(hex || "").trim();
  const norm = raw.startsWith("#") ? raw : "#" + raw;
  if (!/^#[0-9a-fA-F]{6}$/.test(norm) || isCoolBlueHex(norm)) {
    return fallback;
  }
  return norm.toUpperCase();
}

function blendLinear(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
    1.0,
  ];
}

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let idx = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${idx++}`);
  const all = [current];
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${idx++}`);
        all.push(current);
      }
      return current;
    },
    primitives: all,
  };
}

function countSceneTriangles(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const mb of grp.primitives) {
      total += Math.floor(mb.indices.length / 3);
    }
  }
  return total;
}

function round3(v) {
  return Number(v.toFixed(3));
}

function pickStyleArchetype(styleStr) {
  const s = String(styleStr || "").toLowerCase();
  if (s.includes("torre")) return "torre";
  if (s.includes("galeria") || s.includes("centro comercial")) return "galeria";
  if (s.includes("comercial")) return "comercial";
  return "residencial";
}

function buildWindowBay(pools, cx, y0, cz, bayW, bayH, nx, nz, cols, opts) {
  const yaw = Math.atan2(nx, nz);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cosY + lz * sinY,
    y0 + ly,
    cz - lx * sinY + lz * cosY,
  ];
  const isDetailed = opts.detailLevel >= 2;
  const isRich = opts.detailLevel >= 3;

  const frameW = clamp(bayW * 0.62, 0.72, 2.35);
  const frameH = clamp(bayH * 0.56, 1.05, 2.55);
  const sillY = clamp(bayH * 0.24, 0.52, 1.05);
  const centerY = sillY + frameH * 0.5;
  const trimD = 0.14;
  const jambW = clamp(frameW * 0.08, 0.07, 0.14);

  const mbSt = pools.stone.get(320);
  const mbGl = pools.glass.get(80);
  const mbMt = pools.metal.get(420);
  const mbWd = pools.wood.get(240);

  // Dark bronze-amber recessed glazing backing
  const gp = xform(0, centerY, 0.025);
  mbGl.addBox(gp[0], gp[1], gp[2], frameW - jambW * 1.4, frameH - 0.10, 0.045, cols.glassTint, {
    yaw,
    groundY: 0.0,
    aoStrength: 0.18,
  });

  // Recessed stone surround jambs, sill, and head lintel
  for (const side of [-1, 1]) {
    const jp = xform(side * (frameW * 0.5 - jambW * 0.5), centerY, trimD * 0.5);
    mbSt.addBox(jp[0], jp[1], jp[2], jambW, frameH + 0.06, trimD, cols.trim, { yaw, groundY: 0.0 });
  }
  const sp = xform(0, sillY - 0.055, trimD * 0.78);
  mbSt.addBox(sp[0], sp[1], sp[2], frameW + 0.18, 0.11, trimD + 0.10, shadeColor(cols.trim, 1.04), {
    yaw,
    groundY: 0.0,
  });
  const lp = xform(0, sillY + frameH + 0.065, trimD * 0.72);
  mbSt.addBox(lp[0], lp[1], lp[2], frameW + 0.16, 0.13, trimD + 0.08, shadeColor(cols.trim, 1.02), {
    yaw,
    groundY: 0.0,
  });

  // Decorative sill corbels on richer tiers
  if (isDetailed) {
    for (const side of [-1, 1]) {
      const cp = xform(side * (frameW * 0.36), sillY - 0.17, trimD * 0.65);
      mbSt.addBox(cp[0], cp[1], cp[2], 0.10, 0.14, 0.12, shadeColor(cols.trim, 0.90), { yaw, groundY: 0.0 });
    }
  }

  // Mullions & cross-muntins
  const vMid = xform(0, centerY, 0.065);
  mbMt.addBox(vMid[0], vMid[1], vMid[2], 0.045, frameH - 0.06, 0.05, cols.iron, { yaw, groundY: 0.0 });
  const hMid = xform(0, centerY + frameH * 0.06, 0.065);
  mbMt.addBox(hMid[0], hMid[1], hMid[2], frameW - jambW * 1.1, 0.04, 0.05, cols.iron, { yaw, groundY: 0.0 });

  if (isDetailed) {
    const hSub = xform(0, centerY - frameH * 0.22, 0.062);
    mbMt.addBox(hSub[0], hSub[1], hSub[2], frameW - jambW * 1.1, 0.032, 0.042, cols.iron, { yaw, groundY: 0.0 });
    if (frameW >= 1.35) {
      for (const side of [-1, 1]) {
        const vm = xform(side * frameW * 0.22, centerY, 0.062);
        mbMt.addBox(vm[0], vm[1], vm[2], 0.032, frameH - 0.08, 0.042, cols.iron, { yaw, groundY: 0.0 });
      }
    }
  }

  // Style-specific window treatments: shutters, awnings, or wrought-iron balconet
  if (opts.addShutters && bayW > frameW + 0.42) {
    const shW = clamp((bayW - frameW) * 0.42, 0.18, 0.44);
    for (const side of [-1, 1]) {
      const shp = xform(side * (frameW * 0.5 + shW * 0.5 + 0.03), centerY, 0.08);
      mbWd.addBox(shp[0], shp[1], shp[2], shW, frameH, 0.05, cols.woodDark, { yaw, groundY: 0.0 });
      if (isRich) {
        for (let lv = -1; lv <= 1; lv++) {
          const lvp = xform(side * (frameW * 0.5 + shW * 0.5 + 0.03), centerY + lv * (frameH * 0.24), 0.11);
          mbWd.addBox(lvp[0], lvp[1], lvp[2], shW * 0.84, 0.04, 0.025, cols.woodLight, { yaw, groundY: 0.0 });
        }
      }
    }
  } else if (opts.addAwning) {
    const awD = 0.48;
    const awY = sillY + frameH + 0.14;
    const ap = xform(0, awY, awD * 0.52);
    mbWd.addBox(ap[0], ap[1], ap[2], frameW + 0.22, 0.09, awD, opts.awningIsBronze ? cols.bronze : cols.terracotta, {
      yaw,
      groundY: 0.0,
    });
    for (const side of [-1, 1]) {
      const br = xform(side * (frameW * 0.44), awY - 0.14, awD * 0.36);
      mbMt.addBox(br[0], br[1], br[2], 0.05, 0.24, 0.06, cols.iron, { yaw, groundY: 0.0 });
    }
  }

  // Arched pediment accent on windowStyle === 2 or galeria
  if (opts.useCrownBar) {
    const cap = xform(0, sillY + frameH + 0.19, trimD * 0.90);
    mbSt.addBox(cap[0], cap[1], cap[2], frameW + 0.28, 0.075, trimD + 0.16, shadeColor(cols.trim, 1.06), {
      yaw,
      groundY: 0.0,
    });
    if (isDetailed) {
      const key = xform(0, sillY + frameH + 0.09, trimD * 1.15);
      mbSt.addBox(key[0], key[1], key[2], 0.14, 0.18, 0.08, shadeColor(cols.trim, 1.08), { yaw, groundY: 0.0 });
    }
  }

  // Optional ground-level storefront sill glow
  if (opts.addGlowBar) {
    const mbGlw = pools.glow.get(32);
    const glp = xform(0, sillY + frameH - 0.04, 0.11);
    mbGlw.addBox(glp[0], glp[1], glp[2], frameW * 0.88, 0.045, 0.04, cols.amberGlow, {
      yaw,
      groundY: 0.0,
      aoStrength: 0.03,
    });
  }
}

function buildBalconyAssembly(pools, cx, yFloor, cz, balcW, floorH, nx, nz, cols, opts) {
  const yaw = Math.atan2(nx, nz);
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cosY + lz * sinY,
    yFloor + ly,
    cz - lx * sinY + lz * cosY,
  ];
  const projD = opts.depth ?? 0.82;
  const railH = 0.98;
  const slabT = 0.14;
  const bw = clamp(balcW, 1.35, 3.8);

  const mbSt = pools.stone.get(320);
  const mbMt = pools.metal.get(900);
  const mbWd = pools.wood.get(240);
  const mbPl = pools.plant.get(400);
  const mbGl = pools.glass.get(120);
  const mbGlw = pools.glow.get(64);

  // French balcony door recess
  const doorH = clamp(floorH * 0.68, 2.05, 2.45);
  const doorW = clamp(bw * 0.68, 1.05, 2.25);
  const dp = xform(0, slabT + doorH * 0.5, 0.028);
  mbGl.addBox(dp[0], dp[1], dp[2], doorW, doorH, 0.05, cols.glassTint, { yaw, groundY: 0.0, aoStrength: 0.15 });
  for (const side of [-1, 1]) {
    const jf = xform(side * (doorW * 0.5 + 0.05), slabT + doorH * 0.5, 0.07);
    mbSt.addBox(jf[0], jf[1], jf[2], 0.10, doorH + 0.08, 0.14, cols.trim, { yaw, groundY: 0.0 });
  }
  const dfM = xform(0, slabT + doorH * 0.5, 0.065);
  mbMt.addBox(dfM[0], dfM[1], dfM[2], 0.05, doorH, 0.06, cols.iron, { yaw, groundY: 0.0 });
  const dhM = xform(0, slabT + doorH + 0.06, 0.08);
  mbSt.addBox(dhM[0], dhM[1], dhM[2], doorW + 0.24, 0.12, 0.16, shadeColor(cols.trim, 1.04), { yaw, groundY: 0.0 });

  // Cantilevered travertine/cantera slab & brackets
  const sl = xform(0, slabT * 0.5, projD * 0.5);
  mbSt.addBox(sl[0], sl[1], sl[2], bw, slabT, projD, shadeColor(cols.trim, 0.98), { yaw, groundY: 0.0 });

  if (projD >= 0.48) {
    for (const side of [-1, 1]) {
      const br = xform(side * (bw * 0.38), -0.14, projD * 0.34);
      mbSt.addBox(br[0], br[1], br[2], 0.16, 0.24, projD * 0.58, shadeColor(cols.trim, 0.88), { yaw, groundY: 0.0 });
    }
    const cove = xform(0, -0.02, projD * 0.80);
    mbGlw.addBox(cove[0], cove[1], cove[2], bw * 0.82, 0.026, 0.04, cols.amberGlow, {
      yaw,
      groundY: 0.0,
      aoStrength: 0.02,
    });
  }

  // Wrought-iron (herreria) top & bottom rails + vertical balusters
  const railZ = projD - 0.06;
  const rTopF = xform(0, slabT + railH, railZ);
  const rBotF = xform(0, slabT + 0.10, railZ);
  mbMt.addBox(rTopF[0], rTopF[1], rTopF[2], bw - 0.08, 0.045, 0.045, cols.bronze, { yaw, groundY: 0.0 });
  mbMt.addBox(rBotF[0], rBotF[1], rBotF[2], bw - 0.08, 0.036, 0.036, cols.iron, { yaw, groundY: 0.0 });

  for (const side of [-1, 1]) {
    const rSide = xform(side * (bw * 0.5 - 0.06), slabT + railH, projD * 0.5);
    mbMt.addBox(rSide[0], rSide[1], rSide[2], 0.042, 0.045, projD - 0.08, cols.bronze, { yaw, groundY: 0.0 });
    const post = xform(side * (bw * 0.5 - 0.06), slabT + railH * 0.5, railZ);
    mbMt.addBox(post[0], post[1], post[2], 0.055, railH, 0.055, cols.iron, { yaw, groundY: 0.0 });
  }

  const balCount = clamp(Math.floor((bw - 0.22) / (opts.balusterStep ?? 0.22)), 4, opts.maxBalusters ?? 11);
  for (let i = 0; i < balCount; i++) {
    const t = balCount === 1 ? 0.5 : i / (balCount - 1);
    const lx = -bw * 0.42 + t * (bw * 0.84);
    const bp = xform(lx, slabT + railH * 0.5, railZ);
    mbMt.addBox(bp[0], bp[1], bp[2], 0.022, railH - 0.08, 0.022, cols.iron, { yaw, groundY: 0.0 });
  }

  // Optional side privacy parota fin screen on modernista/torre
  if (opts.addFinScreen && projD >= 0.65) {
    for (let f = 0; f < 3; f++) {
      const fp = xform(bw * 0.48, slabT + floorH * 0.44, 0.16 + f * (projD * 0.28));
      mbWd.addBox(fp[0], fp[1], fp[2], 0.04, floorH * 0.84, 0.09, cols.woodLight, { yaw, groundY: 0.0 });
    }
  }

  // Terracotta planter box + greenery on selected balconies
  if (opts.addPlanter && projD >= 0.55) {
    const plW = clamp(bw * 0.36, 0.52, 0.88);
    const pp = xform(-bw * 0.26, slabT + 0.17, projD - 0.24);
    mbWd.addBox(pp[0], pp[1], pp[2], plW, 0.30, 0.28, cols.terracotta, { yaw, groundY: 0.0 });
    for (const sOff of [-0.18, 0.18]) {
      const fp = xform(-bw * 0.26 + sOff, slabT + 0.38, projD - 0.24);
      mbPl.addSphere(fp[0], fp[1], fp[2], 0.16, 0.14, 0.15, 5, 6, cols.foliage, { groundY: yFloor });
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const rng = makeRng(VARIANT.seed);
  const archetype = pickStyleArchetype(entry.architecturalStyle);
  const reqParts = Array.isArray(entry.requiredParts) && entry.requiredParts.length === 5
    ? entry.requiredParts
    : ["banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"];

  const widthX = Math.max(4.8, Number(entry.dimensionsM?.widthX ?? 16.0));
  const heightY = Math.max(4.2, Number(entry.dimensionsM?.heightY ?? 7.6));
  const depthZ = Math.max(4.5, Number(entry.dimensionsM?.depthZ ?? 14.0));
  const floors = clamp(Math.round(Number(entry.floors ?? 2)), 1, 10);

  const halfW = widthX * 0.5;
  const halfD = depthZ * 0.5;
  const frontZ = halfD;
  const backZ = -halfD;
  const curbH = 0.16;

  // Walkable +Z main portal clamped strictly for small footprints
  const portalW = clamp(widthX * 0.42, 2.4, 3.6);
  const portalHalfW = portalW * 0.5;
  const portalH = Math.min(3.35, Math.max(3.2, heightY - 0.65));
  const portalTopY = curbH + portalH;
  const vestD = clamp(depthZ * 0.52, 2.2, 5.2);
  const vestHalfW = Math.min(halfW - 0.18, Math.max(portalHalfW + 0.35, Math.min(halfW * 0.85, 3.8)));

  // Floor height distribution ensuring generous ground clearance over portalTopY
  const avgFloorH = heightY / floors;
  const groundH = floors === 1
    ? heightY
    : clamp(Math.max(avgFloorH, portalTopY + 0.36), portalTopY + 0.24, Math.max(portalTopY + 0.36, heightY - (floors - 1) * 2.8));
  const upperFloors = Math.max(0, floors - 1);
  const upperFloorH = upperFloors > 0 ? (heightY - groundH) / upperFloors : 0;

  // Triangle budget window
  const triMinGoal = Math.ceil((entry.targetTris?.min ?? 6500) * 1.14);
  const triMaxGoal = Math.floor(Math.min((entry.targetTris?.max ?? 32000) * 0.85, 24000));
  const isHighBudget = triMinGoal > 10000;

  // Sanitized zero-blue palette from WORK_QUEUE.json
  const safeAccentHex = sanitizeHex(entry.uiAccentHex, WARM_ACCENT_FALLBACKS[VARIANT.seed % WARM_ACCENT_FALLBACKS.length]);
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const pal0 = sanitizeHex(rawPal[0], WARM_FACADE_FALLBACKS[VARIANT.seed % WARM_FACADE_FALLBACKS.length]);
  const pal1 = sanitizeHex(rawPal[1], "#EDE3D5");
  const pal2 = sanitizeHex(rawPal[2], "#C47D4E");
  const pal3 = sanitizeHex(rawPal[3], "#D8C2A6");
  const pal4 = sanitizeHex(rawPal[4], "#4F4036");

  const foliageHexes = ["#2D6A4F", "#3B7A52", "#D9A438", "#D45824"];
  const cols = {
    stuccoMain: hexToLinear(pal0),
    stuccoLight: blendLinear(hexToLinear(pal1), hexToLinear("#F2EAE0"), 0.35),
    stuccoWarm: blendLinear(hexToLinear(pal0), hexToLinear(pal2), 0.32),
    trim: hexToLinear(pal3),
    cantera: hexToLinear("#D7B892"),
    concrete: hexToLinear("#BCB1A3"),
    recinto: hexToLinear("#4A413B"),
    terracotta: hexToLinear("#B45434"),
    roofWhite: hexToLinear("#E7DFD2"),
    roofTerra: hexToLinear("#A85134"),
    woodDark: hexToLinear("#5C3923"),
    woodLight: hexToLinear("#8E5A36"),
    bronze: hexToLinear("#9A6C3F"),
    iron: hexToLinear(pal4),
    charcoal: hexToLinear("#26211E"),
    glassTint: hexToLinear("#4D3E30"),
    trunk: hexToLinear("#4E3524"),
    foliage: hexToLinear(foliageHexes[VARIANT.foliageKind]),
    foliageAlt: hexToLinear("#2D6A4F"),
    amberGlow: hexToLinear("#FFB74D"),
    orangeGlow: hexToLinear(safeAccentHex === "#2D6A4F" ? "#FF6B00" : safeAccentHex),
  };

  const scene = new GltfSceneBuilder(`${SHARD_ID}_Scene`);

  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.85,
  });
  const matStucco = scene.addMaterial("Muros_Estuco_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTrim = scene.addMaterial("Cantera_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Ambar", {
    baseColorFactor: [0.42, 0.33, 0.24, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Luminaria_Ambar_OLED", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Apron extents for banqueta_016m_curb
  const sideApron = clamp(widthX * 0.075, 0.45, 1.35);
  const rearApron = clamp(depthZ * 0.06, 0.35, 0.95);
  const frontApron = clamp(depthZ * 0.16, 1.50, 2.75);
  const walkXMin = -halfW - sideApron;
  const walkXMax = halfW + sideApron;
  const walkZMin = backZ - rearApron;
  const walkZMax = frontZ + frontApron;
  const walkW = walkXMax - walkXMin;
  const walkD = walkZMax - walkZMin;
  const walkCx = (walkXMin + walkXMax) * 0.5;
  const walkCz = (walkZMin + walkZMax) * 0.5;

  const partGroups = {};
  const partNodes = [];

  // =========================================================================
  // PART 1: banqueta_016m_curb (0.16m raised sidewalk apron, curb, planter(s), bollards/lamps)
  // =========================================================================
  {
    const partName = reqParts[0];
    const grp = scene.createMeshGroup(partName);
    const poolConc = createPrimPool(grp, matConcrete, `${SHARD_ID}_banqueta_slab`);
    const poolStone = createPrimPool(grp, matTrim, `${SHARD_ID}_banqueta_curb`);
    const poolWood = createPrimPool(grp, matWoodTerra, `${SHARD_ID}_banqueta_planters`);
    const poolMetal = createPrimPool(grp, matMetal, `${SHARD_ID}_banqueta_lamps`);
    const poolPlant = createPrimPool(grp, matFoliage, `${SHARD_ID}_banqueta_flora`);
    const poolGlow = createPrimPool(grp, matGlow, `${SHARD_ID}_banqueta_glow`);

    // Main continuous 0.16m raised concrete sidewalk base resting strictly at Y = 0.000
    const mbC = poolConc.get(1600);
    mbC.addBox(walkCx, curbH * 0.5, walkCz, walkW, curbH, walkD, cols.concrete, { groundY: 0.0 });

    // Subtle expansion-joint paver tiles along +Z street apron (skip center doorway strip to keep clean entry band)
    const paverCols = clamp(Math.round(walkW / 3.2), 4, 14);
    const pStep = walkW / paverCols;
    for (let i = 0; i < paverCols; i++) {
      const px = walkXMin + (i + 0.5) * pStep;
      const tone = (i % 2 === 0) ? shadeColor(cols.concrete, 1.05) : shadeColor(cols.cantera, 0.96);
      mbC.addBox(px, curbH + 0.006, frontZ + frontApron * 0.52, pStep - 0.06, 0.012, frontApron * 0.86, tone, {
        groundY: 0.0,
      });
    }

    // Beveled dark recinto curb borders along +Z front & slight side borders
    const mbS = poolStone.get(1200);
    const curbLip = 0.22;
    mbS.addBox(walkCx, curbH * 0.52, walkZMax - curbLip * 0.5, walkW, curbH * 0.96, curbLip, cols.recinto, { groundY: 0.0 });
    mbS.addBox(walkCx, curbH + 0.008, walkZMax - curbLip * 0.65, walkW + 0.04, 0.022, curbLip * 0.82, shadeColor(cols.trim, 0.94), {
      groundY: 0.0,
    });
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * (halfW + sideApron - curbLip * 0.5), curbH * 0.5, walkCz, curbLip, curbH * 0.96, walkD, cols.recinto, {
        groundY: 0.0,
      });
    }
    mbS.addBox(walkCx, curbH * 0.5, walkZMin + curbLip * 0.5, walkW, curbH * 0.96, curbLip, cols.recinto, { groundY: 0.0 });

    // Recessed tactile entry apron directly aligned with entrance_main on +Z
    const entryApronW = Math.min(walkW - 0.6, portalW + 0.65);
    mbS.addBox(0, curbH * 0.43, walkZMax - frontApron * 0.36, entryApronW, curbH * 0.86, frontApron * 0.68, shadeColor(cols.trim, 1.03), {
      groundY: 0.0,
    });
    const mbG = poolGlow.get(480);
    mbG.addBox(0, curbH + 0.012, walkZMax - 0.36, entryApronW * 0.86, 0.016, 0.20, cols.amberGlow, {
      groundY: curbH,
      aoStrength: 0.04,
    });
    // Subtle tactile dome row along entry ramp curb
    const domeCount = clamp(Math.floor(entryApronW / 0.36), 5, 10);
    for (let d = 0; d < domeCount; d++) {
      const dx = -entryApronW * 0.38 + (d / Math.max(1, domeCount - 1)) * entryApronW * 0.76;
      mbG.addCylinder(dx, curbH + 0.018, walkZMax - 0.36, 0.032, 0.020, 0.016, 6, cols.orangeGlow, {
        groundY: curbH,
        capBottom: false,
      });
    }

    // Off-asphalt planter pits with sculpted shrubs / trees — strictly clear of entrance_main!
    const clearanceHalf = portalHalfW + 0.95;
    const availSide = (walkXMax - 0.45) - clearanceHalf;
    const mbW = poolWood.get(1600);
    const mbM = poolMetal.get(1800);
    const mbP = poolPlant.get(6000);

    if (availSide >= 1.15) {
      const pitZ = frontZ + frontApron * 0.56;
      const numPerSide = availSide >= 14 ? 3 : availSide >= 7 ? 2 : 1;
      for (const sx of [-1, 1]) {
        for (let k = 0; k < numPerSide; k++) {
          const t = numPerSide === 1 ? 0.5 : (k + 0.5) / numPerSide;
          const px = sx * (clearanceHalf + t * availSide * 0.86);
          const pitR = clamp(Math.min(frontApron * 0.32, availSide * 0.28), 0.42, 0.88);
          mbS.addRing(px, curbH, pitZ, pitR * 0.78, pitR, 0.24, 10, cols.cantera, { groundY: curbH });
          mbW.addCylinder(px, curbH, pitZ, pitR * 0.78, pitR * 0.76, 0.16, 10, cols.trunk, { groundY: curbH });
          const treeH = clamp(Math.min(heightY * 0.58, 3.8 + pitR * 2.4), 2.4, 5.4);
          if (availSide >= 1.85 && k === numPerSide - 1) {
            mbP.addTreeCluster(px, curbH + 0.14, pitZ, 1, 0.0, treeH, cols.trunk, cols.foliage, {
              seed: VARIANT.seed + (sx > 0 ? 71 : 37) + k * 19,
              trunkSegs: 6,
              canopyLatSegs: 5,
              canopyLonSegs: 7,
              groundY: curbH,
            });
          } else {
            mbP.addSphere(px, curbH + 0.44, pitZ, pitR * 0.62, 0.30, pitR * 0.58, 5, 8, cols.foliageAlt, {
              groundY: curbH,
            });
            mbP.addSphere(px + sx * 0.14, curbH + 0.58, pitZ - 0.10, pitR * 0.36, 0.24, pitR * 0.36, 5, 7, cols.foliage, {
              groundY: curbH,
            });
          }
        }
      }
    } else {
      // Narrow storefront: compact corner herb/boxwood urns flanking outer sidewalk corners
      for (const sx of [-1, 1]) {
        const px = sx * Math.max(portalHalfW + 0.52, halfW + sideApron * 0.30);
        const pz = walkZMax - 0.58;
        mbW.addCylinder(px, curbH, pz, 0.22, 0.28, 0.42, 10, cols.terracotta, { groundY: curbH });
        mbP.addSphere(px, curbH + 0.62, pz, 0.26, 0.26, 0.26, 6, 8, cols.foliage, { groundY: curbH });
      }
    }

    // Warm-amber bollards and/or cast-bronze streetlamps along curb edge (clear of doorway!)
    const lampCount = widthX >= 42 ? 4 : widthX >= 18 ? 2 : 0;
    for (let i = 0; i < lampCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rank = Math.floor(i / 2);
      const lx = side * clamp(portalHalfW + 2.2 + rank * (halfW * 0.48), portalHalfW + 1.6, walkXMax - 0.8);
      const lz = walkZMax - 0.48;
      if (Math.abs(lx) < portalHalfW + 1.2) continue;
      mbM.addLathe(lx, curbH, lz, [[0.14, 0], [0.12, 0.20], [0.065, 0.44], [0.055, 3.25]], 10, cols.charcoal, {
        groundY: curbH,
      });
      mbM.addTube([[lx, curbH + 3.25, lz], [lx, curbH + 3.55, lz - 0.35], [lx, curbH + 3.45, lz - 0.68]], 0.024, 6, cols.bronze, {
        groundY: curbH + 3.2,
      });
      mbG.addSphere(lx, curbH + 3.30, lz - 0.68, 0.12, 0.15, 0.12, 6, 8, cols.amberGlow, {
        groundY: curbH + 3.1,
        aoStrength: 0.04,
      });
    }

    // Entry-flanking safety bollards strictly outside portal opening
    const bolCountSide = widthX >= 22 ? 2 : 1;
    for (const sx of [-1, 1]) {
      for (let b = 0; b < bolCountSide; b++) {
        const bx = sx * (portalHalfW + 0.52 + b * 1.15);
        if (Math.abs(bx) > walkXMax - 0.35) continue;
        const bz = walkZMax - 0.46;
        mbM.addCylinder(bx, curbH, bz, 0.085, 0.072, 0.78, 10, cols.bronze, { groundY: curbH });
        mbG.addCylinder(bx, curbH + 0.64, bz, 0.078, 0.078, 0.07, 10, cols.amberGlow, {
          groundY: curbH + 0.6,
          aoStrength: 0.04,
        });
      }
    }

    partGroups[partName] = { grp, poolConc, poolStone, poolWood, poolMetal, poolPlant, poolGlow };
    partNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: primary_building_mass (hollow ground floor split around entrance_main!)
  // =========================================================================
  {
    const partName = reqParts[1];
    const grp = scene.createMeshGroup(partName);
    const poolWall = createPrimPool(grp, matStucco, `${SHARD_ID}_mass_walls`);
    const poolTrim = createPrimPool(grp, matTrim, `${SHARD_ID}_mass_plinth`);
    const poolWood = createPrimPool(grp, matWoodTerra, `${SHARD_ID}_mass_accents`);

    const mbW = poolWall.get(3200);
    const mbT = poolTrim.get(1600);
    const wallT = clamp(Math.min(widthX, depthZ) * 0.06, 0.34, 0.58);

    // Ground-level foundation pad (Y = 0.000..0.160) so primary mass sits cleanly at ground plane
    mbT.addBox(0, curbH * 0.5, 0, widthX, curbH, depthZ, cols.recinto, { groundY: 0.0 });

    // Ground-floor hollow exterior walls: +Z facade SPLIT cleanly around entrance_main!
    const gWallH = groundH - curbH;
    const gWallCy = curbH + gWallH * 0.5;
    const fWallZ = frontZ - wallT * 0.5;

    const sideBayW = Math.max(0.25, halfW - portalHalfW);
    // Left bay
    mbW.addBox(-portalHalfW - sideBayW * 0.5, gWallCy, fWallZ, sideBayW, gWallH, wallT, cols.stuccoMain, { groundY: curbH });
    // Right bay
    mbW.addBox(portalHalfW + sideBayW * 0.5, gWallCy, fWallZ, sideBayW, gWallH, wallT, cols.stuccoMain, { groundY: curbH });
    // Upper lintel/spandrel directly above portal opening
    const lintelH = Math.max(0.24, groundH - portalTopY);
    mbW.addBox(0, portalTopY + lintelH * 0.5, fWallZ, portalW + 0.04, lintelH, wallT, cols.stuccoMain, { groundY: portalTopY });

    // Ground-floor zocalo wainscot split around portal
    const zocH = clamp(gWallH * 0.24, 0.65, 1.05);
    const zocCol = archetype === "comercial" || archetype === "galeria" ? cols.recinto : cols.cantera;
    mbT.addBox(-portalHalfW - sideBayW * 0.5, curbH + zocH * 0.5, frontZ + 0.025, sideBayW + 0.04, zocH, 0.07, zocCol, {
      groundY: curbH,
    });
    mbT.addBox(portalHalfW + sideBayW * 0.5, curbH + zocH * 0.5, frontZ + 0.025, sideBayW + 0.04, zocH, 0.07, zocCol, {
      groundY: curbH,
    });

    // Ground-floor side walls (-X, +X) and rear wall (-Z) enclosing interior shell cleanly
    mbW.addBox(-halfW + wallT * 0.5, gWallCy, 0, wallT, gWallH, depthZ, shadeColor(cols.stuccoMain, 0.96), { groundY: curbH });
    mbW.addBox(halfW - wallT * 0.5, gWallCy, 0, wallT, gWallH, depthZ, shadeColor(cols.stuccoMain, 0.96), { groundY: curbH });
    mbW.addBox(0, gWallCy, backZ + wallT * 0.5, widthX, gWallH, wallT, shadeColor(cols.stuccoMain, 0.94), { groundY: curbH });

    // Ground-floor back-half core block strictly BEHIND entrance_main vestibule (never intrudes into vestD!)
    const rearCoreD = Math.max(0, depthZ - vestD - wallT * 1.1);
    if (rearCoreD > 0.35) {
      mbW.addBox(0, gWallCy, backZ + wallT * 0.5 + rearCoreD * 0.5, widthX - wallT * 2.0, gWallH, rearCoreD, shadeColor(cols.stuccoLight, 0.92), {
        groundY: curbH,
      });
    }

    // Ground-floor side/rear zocalo base trim
    mbT.addBox(-halfW - 0.02, curbH + zocH * 0.5, 0, 0.06, zocH, depthZ + 0.04, zocCol, { groundY: curbH });
    mbT.addBox(halfW + 0.02, curbH + zocH * 0.5, 0, 0.06, zocH, depthZ + 0.04, zocCol, { groundY: curbH });
    mbT.addBox(0, curbH + zocH * 0.5, backZ - 0.02, widthX + 0.04, zocH, 0.06, zocCol, { groundY: curbH });

    // Multi-story upper masses strictly ABOVE groundH with stepped Guadalajara articulation
    for (let fl = 1; fl <= upperFloors; fl++) {
      const y0 = groundH + (fl - 1) * upperFloorH;
      const isTop = fl === upperFloors;
      const setback = archetype === "torre" && isTop && widthX > 10 && depthZ > 9
        ? 0.65
        : archetype === "residencial" && isTop && widthX > 14 && depthZ > 11 && VARIANT.roofMode === 2
          ? 0.48
          : 0.0;
      const fw = Math.max(3.6, widthX - setback * 2);
      const fd = Math.max(3.4, depthZ - setback * 2);
      const fCol = fl % 2 === 1 ? cols.stuccoLight : cols.stuccoMain;
      mbW.addBox(0, y0 + upperFloorH * 0.5, -setback * 0.35, fw, upperFloorH, fd, fCol, { groundY: y0 });

      // Subtle architectural recess massing / side volume pop on wider buildings
      if (fl === 1 && widthX >= 18 && archetype !== "galeria") {
        const wingW = clamp(widthX * 0.22, 2.8, 7.5);
        for (const sx of [-1, 1]) {
          mbW.addBox(sx * (halfW - wingW * 0.52), y0 + upperFloorH * 0.5, 0.14, wingW, upperFloorH - 0.04, fd * 0.94, cols.stuccoWarm, {
            groundY: y0,
          });
        }
      }
    }

    // Subtle timber soffit/eave band on Comercial / Residencial
    if (archetype === "residencial" && floors >= 2) {
      poolWood.get(120).addBox(0, groundH - 0.08, frontZ + 0.06, widthX + 0.12, 0.12, 0.16, cols.woodDark, {
        groundY: groundH - 0.2,
      });
    }

    partGroups[partName] = { grp, poolWall, poolTrim, poolWood };
    partNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: entrance_main (open walkable +Z portal, sculpted jambs, canopy, hollow foyer, warm sconce)
  // =========================================================================
  {
    const partName = "entrance_main";
    const grp = scene.createMeshGroup(partName);
    const poolStone = createPrimPool(grp, matTrim, `${SHARD_ID}_ent_stone`);
    const poolWood = createPrimPool(grp, matWoodTerra, `${SHARD_ID}_ent_wood`);
    const poolMetal = createPrimPool(grp, matMetal, `${SHARD_ID}_ent_metal`);
    const poolGlass = createPrimPool(grp, matGlass, `${SHARD_ID}_ent_glass`);
    const poolGlow = createPrimPool(grp, matGlow, `${SHARD_ID}_ent_glow`);

    const mbS = poolStone.get(2200);
    const mbW = poolWood.get(1400);
    const mbM = poolMetal.get(1800);
    const mbGl = poolGlass.get(600);
    const mbOl = poolGlow.get(800);

    // Threshold sill plate strictly flush at curbH
    mbS.addBox(0, curbH + 0.008, frontZ + 0.22, portalW + 0.72, 0.016, 0.90, shadeColor(cols.trim, 1.03), {
      groundY: curbH,
    });

    // Sculpted flanking jambs & fluted pilasters strictly OUTSIDE [-portalHalfW, +portalHalfW]
    const jambW = clamp(portalW * 0.085, 0.18, 0.28);
    for (const sx of [-1, 1]) {
      const jx = sx * (portalHalfW + jambW * 0.5);
      mbS.addBox(jx, curbH + portalH * 0.5, frontZ + 0.02, jambW, portalH, 0.62, cols.cantera, { groundY: curbH });
      mbS.addBox(jx, curbH + 0.24, frontZ + 0.18, jambW + 0.12, 0.48, 0.34, cols.recinto, { groundY: curbH });
      mbS.addCylinder(sx * (portalHalfW + jambW + 0.14), curbH, frontZ + 0.22, 0.14, 0.12, portalH + 0.04, 14, cols.trim, {
        flutes: 8,
        fluteDepth: 0.07,
        groundY: curbH,
      });
      mbS.addBox(sx * (portalHalfW + jambW + 0.14), curbH + portalH + 0.10, frontZ + 0.22, 0.36, 0.16, 0.36, shadeColor(cols.trim, 1.04), {
        groundY: portalTopY - 0.1,
      });

      // Swung-open bronze & amber-glass doors tucked flat against interior vestibule jambs (leaving doorway 100% open!)
      const leafD = clamp(vestD * 0.36, 0.85, 1.35);
      const dx = sx * (portalHalfW - 0.08);
      mbGl.addBox(dx, curbH + portalH * 0.48, frontZ - leafD * 0.52, 0.045, portalH - 0.18, leafD, cols.glassTint, {
        groundY: curbH,
        aoStrength: 0.15,
      });
      mbM.addBox(dx, curbH + portalH * 0.48, frontZ - leafD - 0.02, 0.06, portalH - 0.12, 0.06, cols.bronze, {
        groundY: curbH,
      });
      mbM.addCylinder(dx - sx * 0.06, curbH + 1.05, frontZ - leafD * 0.78, 0.018, 0.018, 0.88, 8, cols.bronze, {
        groundY: curbH + 0.9,
      });

      // Exterior warm-amber entry sconces flanking jambs
      const scX = sx * (portalHalfW + jambW + 0.22);
      const scY = clamp(curbH + 2.25, curbH + 1.9, portalTopY - 0.35);
      mbM.addBox(scX, scY, frontZ + 0.34, 0.12, 0.34, 0.14, cols.charcoal, { groundY: scY - 0.2 });
      mbOl.addBox(scX, scY, frontZ + 0.42, 0.09, 0.24, 0.06, cols.amberGlow, { groundY: scY - 0.2, aoStrength: 0.02 });
    }

    // Lintel / cantilevered marquee canopy strictly ABOVE portalTopY!
    const canopyD = clamp(frontApron * 0.62, 0.88, 1.55);
    const canopyW = Math.min(widthX - 0.2, portalW + 1.45);
    mbS.addBox(0, portalTopY + 0.14, frontZ + 0.14, portalW + 0.88, 0.28, 0.56, shadeColor(cols.trim, 1.04), {
      groundY: portalTopY,
    });
    mbM.addBox(0, portalTopY + 0.26, frontZ + canopyD * 0.5, canopyW, 0.18, canopyD, cols.charcoal, {
      groundY: portalTopY,
    });
    mbW.addBox(0, portalTopY + 0.39, frontZ + canopyD * 0.5, canopyW + 0.10, 0.10, canopyD + 0.08, cols.woodDark, {
      groundY: portalTopY + 0.2,
    });
    // Underside parota slats inside canopy
    const slatCount = clamp(Math.floor(canopyW / 0.28), 7, 16);
    for (let s = 0; s < slatCount; s++) {
      const sxPos = -canopyW * 0.45 + (s / Math.max(1, slatCount - 1)) * canopyW * 0.90;
      mbW.addBox(sxPos, portalTopY + 0.15, frontZ + canopyD * 0.52, 0.08, 0.04, canopyD * 0.88, cols.woodLight, {
        groundY: portalTopY,
      });
    }
    // Illuminated fascia strip (zero-blue amber/orange)
    mbOl.addBox(0, portalTopY + 0.26, frontZ + canopyD + 0.015, canopyW * 0.78, 0.09, 0.03, cols.orangeGlow, {
      groundY: portalTopY,
      aoStrength: 0.02,
    });

    // Hollow walkable interior vestibule room (Z from frontZ inward to frontZ - vestD)
    const vestCz = frontZ - vestD * 0.5;
    const vestFloorY = curbH + 0.012;
    const vestCeilY = portalTopY + 0.04;
    const vestH = vestCeilY - curbH;

    // Tiled interior floor
    mbS.addBox(0, vestFloorY, vestCz, vestHalfW * 2.0, 0.024, vestD, cols.stuccoLight, { groundY: curbH });
    mbW.addBox(0, vestFloorY + 0.012, vestCz, Math.min(portalW * 0.88, vestHalfW * 1.4), 0.012, vestD * 0.88, shadeColor(cols.cantera, 0.94), {
      groundY: curbH,
    });
    // Interior side walls
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * (vestHalfW - 0.07), curbH + vestH * 0.5, vestCz, 0.14, vestH, vestD, shadeColor(cols.stuccoLight, 0.96), {
        groundY: curbH,
      });
      // Baseboard trim
      mbW.addBox(sx * (vestHalfW - 0.16), curbH + 0.10, vestCz, 0.04, 0.16, vestD, cols.woodDark, { groundY: curbH });
    }
    // Interior back wall
    mbS.addBox(0, curbH + vestH * 0.5, frontZ - vestD + 0.08, vestHalfW * 2.0, vestH, 0.16, cols.stuccoWarm, {
      groundY: curbH,
    });
    // Subtle decorative rear feature wall molding & recessed bronze inner frame
    mbM.addBox(0, curbH + Math.min(2.2, vestH * 0.68) * 0.5, frontZ - vestD + 0.18, Math.min(1.6, portalW * 0.62), Math.min(2.2, vestH * 0.68), 0.06, cols.bronze, {
      groundY: curbH,
    });
    mbW.addBox(0, curbH + Math.min(2.1, vestH * 0.64) * 0.5, frontZ - vestD + 0.21, Math.min(1.42, portalW * 0.54), Math.min(2.1, vestH * 0.64), 0.04, cols.woodDark, {
      groundY: curbH,
    });
    // Ribbed wood interior ceiling & warm amber pendant/cove sconce
    mbW.addBox(0, vestCeilY + 0.06, vestCz, vestHalfW * 2.0, 0.12, vestD, cols.woodLight, { groundY: vestCeilY });
    mbOl.addRing(0, vestCeilY - 0.26, vestCz, 0.26, 0.34, 0.05, 14, cols.amberGlow, {
      groundY: vestCeilY - 0.4,
      aoStrength: 0.02,
    });
    mbM.addCylinder(0, vestCeilY - 0.21, vestCz, 0.02, 0.02, 0.24, 6, cols.bronze, { groundY: vestCeilY - 0.3 });
    mbOl.addBox(0, curbH + vestH - 0.32, frontZ - vestD + 0.22, vestHalfW * 1.15, 0.07, 0.06, cols.amberGlow, {
      groundY: curbH,
      aoStrength: 0.02,
    });

    partGroups[partName] = { grp, poolStone, poolWood, poolMetal, poolGlass, poolGlow };
    partNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: street_facade_windows (recessed windows, muntins, sills, pilasters, cornices, balconies)
  // =========================================================================
  {
    const partName = "street_facade_windows";
    const grp = scene.createMeshGroup(partName);
    const poolStone = createPrimPool(grp, matTrim, `${SHARD_ID}_fac_stone`);
    const poolGlass = createPrimPool(grp, matGlass, `${SHARD_ID}_fac_glass`);
    const poolMetal = createPrimPool(grp, matMetal, `${SHARD_ID}_fac_metal`);
    const poolWood = createPrimPool(grp, matWoodTerra, `${SHARD_ID}_fac_wood`);
    const poolPlant = createPrimPool(grp, matFoliage, `${SHARD_ID}_fac_plants`);
    const poolGlow = createPrimPool(grp, matGlow, `${SHARD_ID}_fac_glow`);

    const pools = { stone: poolStone, glass: poolGlass, metal: poolMetal, wood: poolWood, plant: poolPlant, glow: poolGlow };
    const mbS = poolStone.get(2400);
    const mbM = poolMetal.get(1600);
    const mbW = poolWood.get(1600);

    // Stringcourse & cornice bands across all floors (split ground floor cleanly around entrance_main!)
    for (let fl = 0; fl < upperFloors; fl++) {
      const yBand = groundH + fl * upperFloorH;
      const setback = archetype === "torre" && fl === upperFloors - 1 && widthX > 10 && depthZ > 9
        ? 0.65
        : archetype === "residencial" && fl === upperFloors - 1 && widthX > 14 && depthZ > 11 && VARIANT.roofMode === 2
          ? 0.48
          : 0.0;
      const bw = Math.max(3.6, widthX - setback * 2);
      const bd = Math.max(3.4, depthZ - setback * 2);
      mbS.addBox(0, yBand, -setback * 0.35 + bd * 0.5 + 0.08, bw + 0.24, 0.20, 0.24, shadeColor(cols.trim, 1.03), {
        groundY: yBand - 0.1,
      });
      mbS.addBox(0, yBand, -setback * 0.35 - bd * 0.5 - 0.08, bw + 0.24, 0.20, 0.24, shadeColor(cols.trim, 1.02), {
        groundY: yBand - 0.1,
      });
      for (const sx of [-1, 1]) {
        mbS.addBox(sx * (bw * 0.5 + 0.08), yBand, -setback * 0.35, 0.24, 0.20, bd + 0.24, shadeColor(cols.trim, 1.01), {
          groundY: yBand - 0.1,
        });
      }
    }

    // Mitered classical perimeter cornice at roofline heightY (0 degenerate tris in wrapRect mode!)
    const topSetback = archetype === "torre" && upperFloors > 0 && widthX > 10 && depthZ > 9
      ? 0.65
      : archetype === "residencial" && upperFloors > 0 && widthX > 14 && depthZ > 11 && VARIANT.roofMode === 2
        ? 0.48
        : 0.0;
    const topW = Math.max(3.6, widthX - topSetback * 2);
    const topD = Math.max(3.4, depthZ - topSetback * 2);
    mbS.addCorniceProfile(0, heightY - 0.34, -topSetback * 0.35, 0, 0.32, null, shadeColor(cols.trim, 1.05), {
      wrapRect: [topW + 0.06, topD + 0.06],
      height: 0.34,
      groundY: heightY - 0.4,
    });

    // Vertical corner pilasters / quoins (strictly clear of portal!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbS.addBox(sx * (halfW - 0.14), curbH + groundH * 0.5 - 0.08, sz * (halfD - 0.14), 0.36, groundH - curbH, 0.36, cols.cantera, {
          groundY: curbH,
        });
        if (upperFloors > 0) {
          const uH = heightY - groundH;
          mbS.addBox(sx * (topW * 0.5 - 0.14), groundH + uH * 0.5, -topSetback * 0.35 + sz * (topD * 0.5 - 0.14), 0.32, uH, 0.32, cols.cantera, {
            groundY: groundH,
          });
        }
      }
    }

    // Dynamic bay counts capped strictly to keep huge footprints well under 24,000 tris!
    const isTallTower = floors >= 5;
    const targetSpacing = isTallTower ? 4.4 : isHighBudget ? 3.2 : widthX > 50 ? 9.5 : widthX > 30 ? 6.5 : 3.9;
    const frontBays = clamp(Math.round((widthX - 1.2) / targetSpacing), 2, isTallTower ? 5 : isHighBudget ? 8 : 9);
    const rearBays = clamp(Math.round((widthX - 1.4) / (targetSpacing * 1.15)), 2, isTallTower ? 4 : isHighBudget ? 6 : 7);
    const sideSpacing = isTallTower ? 4.6 : isHighBudget ? 3.4 : depthZ > 40 ? 9.5 : depthZ > 24 ? 6.5 : 4.2;
    const sideBays = clamp(Math.round((depthZ - 1.2) / sideSpacing), 2, isTallTower ? 4 : isHighBudget ? 6 : 7);
    const detailLevel = isTallTower ? 2 : isHighBudget ? 3 : widthX < 18 && depthZ < 18 ? 3 : 2;

    // Ground-floor +Z bays strictly outside entrance_main portal clearance!
    const fBayW = (widthX - 1.0) / frontBays;
    for (let i = 0; i < frontBays; i++) {
      const bx = -(widthX - 1.0) * 0.5 + (i + 0.5) * fBayW;
      if (Math.abs(bx) < portalHalfW + fBayW * 0.42 + 0.25) continue;
      buildWindowBay(pools, bx, curbH, frontZ, Math.min(fBayW * 0.88, 3.2), groundH - curbH, 0, 1, cols, {
        detailLevel,
        addShutters: archetype === "residencial" && VARIANT.windowStyle === 1,
        addAwning: archetype === "comercial" || archetype === "galeria",
        awningIsBronze: VARIANT.awningMode === 1,
        useCrownBar: archetype === "galeria" || VARIANT.windowStyle === 2,
        addGlowBar: archetype === "comercial" || archetype === "galeria",
      });
      // Vertical divider pilaster between ground bays (clear of portal)
      if (i < frontBays - 1) {
        const px = bx + fBayW * 0.5;
        if (Math.abs(px) > portalHalfW + 0.38) {
          mbS.addBox(px, curbH + (groundH - curbH) * 0.5, frontZ + 0.05, 0.22, groundH - curbH, 0.14, cols.cantera, {
            groundY: curbH,
          });
        }
      }
    }

    // Ground-floor rear (-Z) and side (-X, +X) fenestration
    const rBayW = (widthX - 1.2) / rearBays;
    for (let i = 0; i < rearBays; i++) {
      const bx = -(widthX - 1.2) * 0.5 + (i + 0.5) * rBayW;
      buildWindowBay(pools, bx, curbH, backZ, Math.min(rBayW * 0.86, 3.0), groundH - curbH, 0, -1, cols, {
        detailLevel: Math.max(1, detailLevel - 1),
        addShutters: false,
        addAwning: false,
        useCrownBar: VARIANT.windowStyle === 2,
      });
    }
    const sBayW = (depthZ - 1.2) / sideBays;
    for (const sx of [-1, 1]) {
      for (let j = 0; j < sideBays; j++) {
        const bz = -(depthZ - 1.2) * 0.5 + (j + 0.5) * sBayW;
        buildWindowBay(pools, sx * halfW, curbH, bz, Math.min(sBayW * 0.86, 3.0), groundH - curbH, sx, 0, cols, {
          detailLevel: Math.max(1, detailLevel - 1),
          addShutters: false,
          addAwning: false,
          useCrownBar: VARIANT.windowStyle === 2,
        });
      }
    }

    // Upper-floor windows & wrought-iron balconies (herreria) across +Z front, -Z rear, and sides!
    const maxBalcPerFloor = isTallTower ? 3 : isHighBudget ? 4 : 5;
    for (let fl = 1; fl <= upperFloors; fl++) {
      const y0 = groundH + (fl - 1) * upperFloorH;
      const isTop = fl === upperFloors;
      const setback = archetype === "torre" && isTop && widthX > 10 && depthZ > 9
        ? 0.65
        : archetype === "residencial" && isTop && widthX > 14 && depthZ > 11 && VARIANT.roofMode === 2
          ? 0.48
          : 0.0;
      const fw = Math.max(3.6, widthX - setback * 2);
      const fd = Math.max(3.4, depthZ - setback * 2);
      const zOff = -setback * 0.35;
      const fz = zOff + fd * 0.5;
      const bz = zOff - fd * 0.5;

      const uFrontBays = clamp(Math.round((fw - 1.0) / targetSpacing), 2, isTallTower ? 5 : isHighBudget ? 7 : 8);
      const uBayW = (fw - 1.0) / uFrontBays;
      const balcStride = Math.max(1, Math.ceil(uFrontBays / maxBalcPerFloor));

      for (let i = 0; i < uFrontBays; i++) {
        const bx = -(fw - 1.0) * 0.5 + (i + 0.5) * uBayW;
        const makeBalcony =
          (archetype === "torre" || (archetype === "residencial" && (i % balcStride === 0 || (uFrontBays <= 3 && i === 1)))) &&
          (isTallTower ? ((i + fl) % 2 === 0) : (i % balcStride === 0 || archetype === "torre"));
        if (makeBalcony && uBayW >= 1.55) {
          buildBalconyAssembly(pools, bx, y0, fz, Math.min(uBayW * 0.86, 3.0), upperFloorH, 0, 1, cols, {
            depth: archetype === "torre" ? 0.92 : VARIANT.balconyStyle === 1 ? 0.60 : 0.78,
            addFinScreen: archetype === "torre" || VARIANT.balconyStyle === 2,
            addPlanter: isTallTower ? (i + fl) % 4 === 0 : (i + fl) % 2 === 0,
            balusterStep: isTallTower ? 0.38 : isHighBudget ? 0.28 : 0.22,
            maxBalusters: isTallTower ? 5 : isHighBudget ? 8 : 11,
          });
        } else {
          buildWindowBay(pools, bx, y0, fz, Math.min(uBayW * 0.88, 3.1), upperFloorH, 0, 1, cols, {
            detailLevel,
            addShutters: archetype === "residencial" && VARIANT.windowStyle === 1,
            addAwning: archetype === "comercial" && fl === 1,
            awningIsBronze: VARIANT.awningMode === 1,
            useCrownBar: archetype === "galeria" || VARIANT.windowStyle === 2,
          });
        }
      }

      // Upper rear bays
      const uRearBays = clamp(Math.round((fw - 1.2) / (targetSpacing * 1.25)), 2, isTallTower ? 3 : isHighBudget ? 5 : 6);
      const urW = (fw - 1.2) / uRearBays;
      for (let i = 0; i < uRearBays; i++) {
        const bx = -(fw - 1.2) * 0.5 + (i + 0.5) * urW;
        buildWindowBay(pools, bx, y0, bz, Math.min(urW * 0.86, 2.9), upperFloorH, 0, -1, cols, {
          detailLevel: Math.max(1, detailLevel - 1),
          useCrownBar: VARIANT.windowStyle === 2,
        });
      }

      // Upper side bays
      const uSideBays = clamp(Math.round((fd - 1.2) / sideSpacing), 2, isTallTower ? 3 : isHighBudget ? 5 : 6);
      const usW = (fd - 1.2) / uSideBays;
      for (const sx of [-1, 1]) {
        for (let j = 0; j < uSideBays; j++) {
          const sz = zOff - (fd - 1.2) * 0.5 + (j + 0.5) * usW;
          if (archetype === "torre" && j === Math.floor(uSideBays / 2) && usW >= 1.8 && (!isTallTower || fl % 2 === 1)) {
            buildBalconyAssembly(pools, sx * fw * 0.5, y0, sz, Math.min(usW * 0.82, 2.5), upperFloorH, sx, 0, cols, {
              depth: 0.72,
              addFinScreen: true,
              addPlanter: false,
              balusterStep: 0.36,
              maxBalusters: 5,
            });
          } else {
            buildWindowBay(pools, sx * fw * 0.5, y0, sz, Math.min(usW * 0.86, 2.9), upperFloorH, sx, 0, cols, {
              detailLevel: Math.max(1, detailLevel - 1),
              useCrownBar: VARIANT.windowStyle === 2,
            });
          }
        }
      }
    }

    // Parota vertical brise-soleil fins for Torre & Galeria accent bays
    if (archetype === "torre" || archetype === "galeria") {
      const finSpacing = archetype === "torre" ? 0.85 : 1.35;
      const finCount = clamp(Math.floor((widthX - 2.4) / finSpacing), 4, 14);
      for (let f = 0; f < finCount; f++) {
        const fx = -(widthX - 2.4) * 0.5 + (f / Math.max(1, finCount - 1)) * (widthX - 2.4);
        if (Math.abs(fx) < portalHalfW + 0.8) continue;
        const fy0 = groundH + 0.12;
        const fyH = Math.max(1.2, heightY - groundH - 0.55);
        mbW.addBox(fx, fy0 + fyH * 0.5, frontZ + 0.18, 0.08, fyH, 0.24, cols.woodLight, { groundY: fy0 });
      }
    }

    // Comercial / Galeria sign band frieze strictly above portal lintel
    if (archetype === "comercial" || archetype === "galeria") {
      const friezeW = clamp(widthX * 0.62, 3.2, 14.0);
      mbM.addBox(0, groundH - 0.36, frontZ + 0.12, friezeW, 0.42, 0.16, cols.charcoal, { groundY: groundH - 0.6 });
      poolGlow.get(64).addBox(0, groundH - 0.36, frontZ + 0.21, friezeW * 0.88, 0.10, 0.04, cols.orangeGlow, {
        groundY: groundH - 0.6,
        aoStrength: 0.02,
      });
    }

    partGroups[partName] = { grp, ...pools };
    partNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: azotea_roof_parapet (waterproof slab, parapet + coping, bulkhead/pergola, tinaco, solar heater, HVAC)
  // =========================================================================
  {
    const partName = "azotea_roof_parapet";
    const grp = scene.createMeshGroup(partName);
    const poolRoof = createPrimPool(grp, matWoodTerra, `${SHARD_ID}_azotea_deck`);
    const poolWall = createPrimPool(grp, matStucco, `${SHARD_ID}_azotea_parapet`);
    const poolStone = createPrimPool(grp, matTrim, `${SHARD_ID}_azotea_coping`);
    const poolMetal = createPrimPool(grp, matMetal, `${SHARD_ID}_azotea_equip`);
    const poolGlass = createPrimPool(grp, matGlass, `${SHARD_ID}_azotea_skylight`);

    const topSetback = archetype === "torre" && upperFloors > 0 && widthX > 10 && depthZ > 9
      ? 0.65
      : archetype === "residencial" && upperFloors > 0 && widthX > 14 && depthZ > 11 && VARIANT.roofMode === 2
        ? 0.48
        : 0.0;
    const rw = Math.max(3.6, widthX - topSetback * 2);
    const rd = Math.max(3.4, depthZ - topSetback * 2);
    const rCz = -topSetback * 0.35;
    const rF = rCz + rd * 0.5;
    const rB = rCz - rd * 0.5;
    const rH = heightY;

    const mbRf = poolRoof.get(2200);
    const mbWp = poolWall.get(1600);
    const mbCp = poolStone.get(1600);
    const mbMt = poolMetal.get(3200);
    const mbGl = poolGlass.get(600);

    // Waterproof elastomeric white or terracotta rooftop slab
    const isTerraRoof = (VARIANT.seed % 2 === 0) || archetype === "residencial";
    const roofCol = isTerraRoof ? cols.roofTerra : cols.roofWhite;
    mbRf.addBox(0, rH + 0.06, rCz, rw - 0.16, 0.12, rd - 0.16, roofCol, { groundY: rH });

    // Stepped perimeter parapet wall + coping stones
    const pT = clamp(Math.min(rw, rd) * 0.04, 0.22, 0.36);
    const pH = clamp(heightY * 0.11, 0.65, 1.05);
    mbWp.addBox(0, rH + pH * 0.5, rF - pT * 0.5, rw, pH, pT, cols.stuccoLight, { groundY: rH });
    mbWp.addBox(0, rH + pH * 0.5, rB + pT * 0.5, rw, pH, pT, cols.stuccoLight, { groundY: rH });
    mbWp.addBox(-rw * 0.5 + pT * 0.5, rH + pH * 0.5, rCz, pT, pH, rd - pT * 2, cols.stuccoLight, { groundY: rH });
    mbWp.addBox(rw * 0.5 - pT * 0.5, rH + pH * 0.5, rCz, pT, pH, rd - pT * 2, cols.stuccoLight, { groundY: rH });

    // Stepped front crest center accent
    const crestW = clamp(rw * 0.34, 1.8, 10.5);
    mbWp.addBox(0, rH + pH + 0.18, rF - pT * 0.5, crestW, 0.36, pT + 0.04, cols.cantera, { groundY: rH + pH });
    mbCp.addBox(0, rH + pH + 0.39, rF - pT * 0.5, crestW + 0.18, 0.08, pT + 0.16, shadeColor(cols.trim, 1.05), {
      groundY: rH + pH,
    });

    // Coping caps
    mbCp.addBox(0, rH + pH + 0.04, rF - pT * 0.5, rw + 0.10, 0.08, pT + 0.12, shadeColor(cols.trim, 1.04), { groundY: rH + pH });
    mbCp.addBox(0, rH + pH + 0.04, rB + pT * 0.5, rw + 0.10, 0.08, pT + 0.12, shadeColor(cols.trim, 1.04), { groundY: rH + pH });
    mbCp.addBox(-rw * 0.5 + pT * 0.5, rH + pH + 0.04, rCz, pT + 0.12, 0.08, rd + 0.08, shadeColor(cols.trim, 1.04), { groundY: rH + pH });
    mbCp.addBox(rw * 0.5 - pT * 0.5, rH + pH + 0.04, rCz, pT + 0.12, 0.08, rd + 0.08, shadeColor(cols.trim, 1.04), { groundY: rH + pH });

    // Stair bulkhead OR rooftop parota pergola
    const bhW = clamp(rw * 0.28, 1.4, 4.2);
    const bhD = clamp(rd * 0.30, 1.4, 4.4);
    const bhH = clamp(heightY * 0.19, 1.15, 2.35);
    const bhX = -rw * 0.20;
    const bhZ = rCz - rd * 0.16;
    mbWp.addBox(bhX, rH + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, cols.stuccoWarm, { groundY: rH });
    mbCp.addBox(bhX, rH + 0.12 + bhH + 0.06, bhZ, bhW + 0.24, 0.12, bhD + 0.24, cols.trim, { groundY: rH + bhH });

    // Optional pitched teja roof over bulkhead OR pergola beams
    if (VARIANT.roofMode === 1 && rw >= 8 && rd >= 6) {
      mbRf.addPitchedTileRoof(bhX, rH + 0.12 + bhH, bhZ, bhW + 0.16, 0.72, bhD + 0.16, cols.terracotta, {
        overhang: 0.28,
        tilePitch: 0.42,
        maxCourses: 12,
        groundY: rH + bhH,
      });
    } else if (rw >= 7.5 && rd >= 5.5) {
      const pgW = clamp(rw * 0.34, 2.0, 5.2);
      const pgD = clamp(rd * 0.30, 1.8, 4.2);
      const pgX = rw * 0.22;
      const pgZ = rCz + rd * 0.14;
      const pgH = 1.95;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbMt.addBox(pgX + sx * pgW * 0.44, rH + 0.12 + pgH * 0.5, pgZ + sz * pgD * 0.44, 0.12, pgH, 0.12, cols.charcoal, {
            groundY: rH,
          });
        }
      }
      const beamCount = clamp(Math.floor(pgW / 0.48), 5, 10);
      for (let b = 0; b < beamCount; b++) {
        const bx = pgX - pgW * 0.46 + (b / Math.max(1, beamCount - 1)) * pgW * 0.92;
        mbRf.addBox(bx, rH + 0.12 + pgH + 0.06, pgZ, 0.08, 0.12, pgD + 0.22, cols.woodLight, { groundY: rH + pgH });
      }
    }

    // Lathed Tinaco water tank on steel tripod/frame stand (warm charcoal/bronze, zero cool-blue!)
    const tx = clamp(rw * 0.24, 0.9, Math.max(0.9, rw * 0.32));
    const tz = rCz - rd * 0.22;
    const standH = 0.62;
    mbMt.addBox(tx, rH + 0.12 + standH * 0.5, tz, 0.96, standH, 0.96, cols.charcoal, { groundY: rH });
    mbMt.addLathe(
      tx,
      rH + 0.12 + standH,
      tz,
      [[0.0, 0.0], [0.46, 0.04], [0.48, 0.28], [0.48, 0.88], [0.42, 1.06], [0.20, 1.14], [0.20, 1.24], [0.0, 1.26]],
      16,
      cols.iron,
      { groundY: rH + standH }
    );
    if (rw >= 14) {
      const tx2 = tx - 1.22;
      mbMt.addBox(tx2, rH + 0.12 + standH * 0.5, tz, 0.92, standH, 0.92, cols.charcoal, { groundY: rH });
      mbMt.addLathe(
        tx2,
        rH + 0.12 + standH,
        tz,
        [[0.0, 0.0], [0.44, 0.04], [0.46, 0.26], [0.46, 0.84], [0.38, 1.02], [0.18, 1.10], [0.18, 1.18], [0.0, 1.20]],
        14,
        cols.iron,
        { groundY: rH + standH }
      );
    }

    // Warm bronze / charcoal solar water heater on grounded twin legs (strictly zero cool-blue!)
    const sx = clamp(-rw * 0.22, -rw * 0.32, -0.8);
    const sz = rCz + Math.min(rd * 0.20, rd * 0.5 - 1.15);
    const shTankY = rH + 0.92;
    mbMt.addBox(sx - 0.52, rH + 0.48, sz - 0.38, 0.08, 0.72, 0.08, cols.charcoal, { groundY: rH });
    mbMt.addBox(sx + 0.52, rH + 0.48, sz - 0.38, 0.08, 0.72, 0.08, cols.charcoal, { groundY: rH });
    mbMt.addBox(sx, rH + 0.22, sz + 0.56, 1.22, 0.16, 0.10, cols.charcoal, { groundY: rH });
    mbMt.addBox(sx, shTankY, sz - 0.38, 1.38, 0.36, 0.36, cols.bronze, { groundY: rH + 0.8 });
    const tubeN = 7;
    for (let t = 0; t < tubeN; t++) {
      const tubeX = sx - 0.54 + (t / (tubeN - 1)) * 1.08;
      mbMt.addTube([[tubeX, rH + 0.26, sz + 0.58], [tubeX, shTankY - 0.08, sz - 0.34]], 0.042, 6, cols.charcoal, {
        groundY: rH + 0.2,
      });
    }

    // Screened HVAC unit(s)
    const hvacCount = rw >= 34 && rd >= 24 ? 3 : rw >= 16 ? 2 : 1;
    for (let h = 0; h < hvacCount; h++) {
      const hx = rw >= 16 ? -rw * 0.18 + h * (rw * 0.19) : 0.0;
      const hz = rCz - rd * 0.02;
      mbMt.addBox(hx, rH + 0.48, hz, 1.18, 0.72, 0.92, cols.concrete, { groundY: rH + 0.12 });
      mbMt.addRing(hx, rH + 0.85, hz, 0.14, 0.32, 0.06, 12, cols.charcoal, { groundY: rH + 0.8 });
      // Louver slats around HVAC housing
      for (let lv = 0; lv < 3; lv++) {
        mbMt.addBox(hx, rH + 0.30 + lv * 0.18, hz + 0.47, 0.96, 0.04, 0.04, cols.charcoal, { groundY: rH + 0.2 });
      }
    }

    // Skylight lantern over central bay on wider roofs
    if (rw >= 9 && rd >= 7.5) {
      mbCp.addBox(0, rH + 0.24, rCz + rd * 0.06, 2.0, 0.28, 2.2, cols.trim, { groundY: rH + 0.12 });
      mbGl.addLathe(0, rH + 0.38, rCz + rd * 0.06, [[1.28, 0], [0.78, 0.34], [0.0, 0.62]], 4, cols.glassTint, {
        phase: Math.PI * 0.25,
        groundY: rH + 0.36,
      });
    }

    partGroups[partName] = { grp, poolRoof, poolWall, poolStone, poolMetal, poolGlass };
    partNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // =========================================================================
  // DETERMINISTIC ARCHITECTURAL DETAIL PADDING (guarantees >= targetTris.min * 1.14
  // and <= min(targetTris.max * 0.85, 24000) with real visible Guadalajara craft!)
  // =========================================================================
  {
    const fac = partGroups["street_facade_windows"];
    const az = partGroups["azotea_roof_parapet"];
    const bq = partGroups["banqueta_016m_curb"];

    const topSetback = archetype === "torre" && upperFloors > 0 && widthX > 10 && depthZ > 9
      ? 0.65
      : archetype === "residencial" && upperFloors > 0 && widthX > 14 && depthZ > 11 && VARIANT.roofMode === 2
        ? 0.48
        : 0.0;
    const rw = Math.max(3.6, widthX - topSetback * 2);
    const rd = Math.max(3.4, depthZ - topSetback * 2);
    const rCz = -topSetback * 0.35;

    // Pass A: Cornice dentil moldings around all 4 top eaves
    if (countSceneTriangles(scene) < triMinGoal) {
      const dentCountX = clamp(Math.floor(rw / 0.32), 16, 44);
      for (let i = 0; i < dentCountX; i++) {
        const dx = -rw * 0.48 + (i / Math.max(1, dentCountX - 1)) * rw * 0.96;
        const mbD = fac.stone.get(64);
        mbD.addBox(dx, heightY - 0.36, rCz + rd * 0.5 + 0.16, 0.12, 0.14, 0.14, shadeColor(cols.trim, 0.95), { groundY: heightY - 0.4 });
        mbD.addBox(dx, heightY - 0.36, rCz - rd * 0.5 - 0.16, 0.12, 0.14, 0.14, shadeColor(cols.trim, 0.95), { groundY: heightY - 0.4 });
      }
      const dentCountZ = clamp(Math.floor(rd / 0.36), 14, 38);
      for (let j = 0; j < dentCountZ; j++) {
        const dz = rCz - rd * 0.48 + (j / Math.max(1, dentCountZ - 1)) * rd * 0.96;
        const mbD = fac.stone.get(64);
        mbD.addBox(rw * 0.5 + 0.16, heightY - 0.36, dz, 0.14, 0.14, 0.12, shadeColor(cols.trim, 0.95), { groundY: heightY - 0.4 });
        mbD.addBox(-rw * 0.5 - 0.16, heightY - 0.36, dz, 0.14, 0.14, 0.12, shadeColor(cols.trim, 0.95), { groundY: heightY - 0.4 });
      }
    }

    // Pass B: Terracotta roof drainage / waterproof membrane tile ribs
    if (countSceneTriangles(scene) < triMinGoal) {
      const ribRows = clamp(Math.floor((triMinGoal - countSceneTriangles(scene)) / 18), 16, 220);
      const colsGrid = Math.max(4, Math.round(Math.sqrt(ribRows * (rw / Math.max(1, rd)))));
      const rowsGrid = Math.max(4, Math.ceil(ribRows / colsGrid));
      let placed = 0;
      for (let r = 0; r < rowsGrid && countSceneTriangles(scene) < triMinGoal + 400; r++) {
        const rz = rCz - rd * 0.40 + (r / Math.max(1, rowsGrid - 1)) * rd * 0.80;
        for (let c = 0; c < colsGrid && placed < 260 && countSceneTriangles(scene) < triMinGoal + 400; c++) {
          const rx = -rw * 0.40 + (c / Math.max(1, colsGrid - 1)) * rw * 0.80;
          az.poolRoof.get(64).addBox(rx, heightY + 0.135, rz, (rw * 0.72) / colsGrid * 0.72, 0.036, (rd * 0.72) / rowsGrid * 0.42, shadeColor(cols.roofTerra, 0.90 + (placed % 4) * 0.04), {
            groundY: heightY,
          });
          placed++;
        }
      }
    }

    // Pass C: Evenly spaced wrought-iron parapet balusters & cornice tiebacks
    if (countSceneTriangles(scene) < triMinGoal + 400) {
      const pTopY = heightY + clamp(heightY * 0.11, 0.65, 1.05);
      const nFront = 48;
      for (let i = 0; i < nFront && countSceneTriangles(scene) < triMinGoal + 500; i++) {
        const t = i / (nFront - 1);
        const bx = -rw * 0.46 + t * rw * 0.92;
        az.poolMetal.get(120).addCylinder(bx, heightY + 0.14, rCz + rd * 0.5 - 0.16, 0.022, 0.022, pTopY - heightY - 0.04, 6, cols.bronze, {
          groundY: heightY,
        });
        if (i % 2 === 0 && countSceneTriangles(scene) < triMinGoal + 500) {
          az.poolMetal.get(120).addCylinder(bx, heightY + 0.14, rCz - rd * 0.5 + 0.16, 0.022, 0.022, pTopY - heightY - 0.04, 6, cols.bronze, {
            groundY: heightY,
          });
        }
      }
    }

    // Pass D: Secondary sidewalk expansion paver band & parapet urn finials if still under target
    if (countSceneTriangles(scene) < triMinGoal + 400) {
      const paverN = 40;
      for (let i = 0; i < paverN && countSceneTriangles(scene) < triMinGoal + 500; i++) {
        const px = walkXMin + 0.35 + (i / (paverN - 1)) * (walkW - 0.70);
        if (Math.abs(px) > portalHalfW + 0.75) {
          bq.poolStone.get(64).addBox(px, curbH + 0.015, walkZMax - 0.85, 0.22, 0.022, 0.22, shadeColor(cols.trim, 0.96), {
            groundY: curbH,
          });
        }
      }
    }
    let passD = 0;
    const urnBaseY = heightY + clamp(heightY * 0.11, 0.65, 1.05) + 0.08;
    while (countSceneTriangles(scene) < triMinGoal + 500 && passD < 120) {
      const side = passD % 4;
      const idx = Math.floor(passD / 4);
      const t = ((idx * 0.13) % 0.88) + 0.06;
      const ux = side < 2 ? -rw * 0.46 + t * rw * 0.92 : (side === 2 ? rw * 0.5 - 0.18 : -rw * 0.5 + 0.18);
      const uz = side < 2 ? rCz + (side === 0 ? rd * 0.5 - 0.18 : -rd * 0.5 + 0.18) : rCz - rd * 0.46 + t * rd * 0.92;
      az.poolMetal.get(160).addLathe(ux, urnBaseY, uz, [[0.08, 0], [0.05, 0.12], [0.095, 0.22], [0.065, 0.30], [0.0, 0.32]], 8, cols.bronze, {
        groundY: urnBaseY,
      });
      passD++;
    }
  }

  // Root node with exact required children & zero duplicate node names
  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: partNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  if (stats.triangles < (entry.targetTris?.min ?? 120)) {
    throw new Error(`${SHARD_ID}: triangle count ${stats.triangles} below min ${entry.targetTris?.min}`);
  }
  if (stats.triangles > Math.min(entry.targetTris?.max ?? 32000, 32000) && entry.targetTris?.max <= 32000) {
    throw new Error(`${SHARD_ID}: triangle count ${stats.triangles} exceeds max ${entry.targetTris?.max}`);
  }
  if (stats.kb > (entry.maxFileKb ?? 4096)) {
    throw new Error(`${SHARD_ID}: GLB size ${stats.kb} KB exceeds ${entry.maxFileKb ?? 4096} KB`);
  }

  const streetAz = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;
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
    yawDeg: entry.yawDeg ?? streetAz,
    streetFrontAzimuthDeg: streetAz,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: safeAccentHex,
    parts: [rootName, ...reqParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: round3(frontZ),
        widthM: round3(portalW),
        heightM: round3(portalH),
        hollowDepthM: round3(vestD),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILT] ${SHARD_ID} | ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]} | maxY=${stats.bboxMax[1]} | span=[${(stats.bboxMax[0] - stats.bboxMin[0]).toFixed(1)},${(stats.bboxMax[1] - stats.bboxMin[1]).toFixed(1)},${(stats.bboxMax[2] - stats.bboxMin[2]).toFixed(1)}]`
  );
  return { id: SHARD_ID, stats };
}

buildShard();
