#!/usr/bin/env node
/**
 * Standalone Procedural glTF 2.0 (.glb) Builder for Shard B0354
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
  clamp,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD_ID = "B0354";

function mulberry32(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return fallback;
  if (g > 135 && b > 135 && r < 95) return fallback;
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  let current = null;
  let seq = 0;
  const ensure = (neededVerts = 64) => {
    if (!current || current.vertexCount + neededVerts > maxVerts) {
      current = grp.addPrimitive(matIdx, `${baseName}_${seq++}`);
    }
    return current;
  };
  return {
    get: ensure,
    box(cx, cy, cz, sx, sy, sz, rgba, opts) {
      if (sx < 1e-4 || sy < 1e-4 || sz < 1e-4) return;
      ensure(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
    },
    cyl(cx, y0, cz, rB, rT, h, segs, rgba, opts) {
      if (h < 1e-4 || (rB < 1e-4 && rT < 1e-4)) return;
      ensure(segs * 6 + 16).addCylinder(cx, y0, cz, rB, rT, h, segs, rgba, opts);
    },
    lathe(cx, y0, cz, prof, segs, rgba, opts) {
      ensure((segs + 1) * prof.length + 16).addLathe(cx, y0, cz, prof, segs, rgba, opts);
    },
    ring(cx, y0, cz, rIn, rOut, h, segs, rgba, opts) {
      ensure(segs * 8 + 16).addRing(cx, y0, cz, rIn, rOut, h, segs, rgba, opts);
    },
    sphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts) {
      ensure((latSegs + 1) * (lonSegs + 1) + 8).addSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts);
    },
    tube(pts, rad, segs, rgba, opts) {
      ensure(pts.length * (segs + 2) + 8).addTube(pts, rad, segs, rgba, opts);
    },
    arch(cx, y0, cz, w, h, d, thick, segs, rgba, opts) {
      ensure(segs * 16 + 32).addArch(cx, y0, cz, w, h, d, thick, segs, rgba, opts);
    },
    cornice(x0, y0, z0, len, d, prof, rgba, opts) {
      ensure(48).addCorniceProfile(x0, y0, z0, len, d, prof, rgba, opts);
    },
    tree(cx, y0, cz, count, rad, h, trunkC, leafC, opts) {
      ensure(2400).addTreeCluster(cx, y0, cz, count, rad, h, trunkC, leafC, opts);
    },
  };
}

function loadEntry() {
  const queuePath = path.resolve(__dirname, "../../WORK_QUEUE.json");
  const raw = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const list = raw.shards || raw.items || raw;
  const entry = list.find((item) => item.id === SHARD_ID);
  if (!entry) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  return entry;
}

function buildWindowUnit(pools, cx, cy, cz, w, h, facing, styleFlags, colors, opts = {}) {
  const yaw = facing === "+Z" ? 0 : facing === "-Z" ? Math.PI : facing === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const nx = Math.sin(yaw);
  const nz = Math.cos(yaw);
  const tx = Math.cos(yaw);
  const tz = -Math.sin(yaw);

  const frameT = 0.085;
  const frameD = 0.22;
  const sillH = 0.11;
  const sillD = 0.26;
  const rec = 0.08;

  // Recessed warm-obsidian glass pane
  pools.glass.box(cx - nx * rec, cy, cz - nz * rec, w - frameT * 1.4, h - frameT * 1.4, 0.06, colors.glass, { yaw });

  // Outer carved cantera surround (top, bottom, left, right)
  pools.trim.box(cx + tx * (-(w * 0.5)), cy, cz + tz * (-(w * 0.5)), frameT, h + frameT, frameD, colors.trim, { yaw });
  pools.trim.box(cx + tx * (w * 0.5), cy, cz + tz * (w * 0.5), frameT, h + frameT, frameD, colors.trim, { yaw });
  pools.trim.box(cx, cy + h * 0.5, cz, w + frameT * 2.0, frameT * 1.25, frameD * 1.08, colors.trim, { yaw });
  pools.trim.box(cx, cy - h * 0.5, cz, w + frameT * 2.4, sillH, sillD, shadeColor(colors.trim, 0.94), { yaw });

  // Subtle lintel cap / keystone
  pools.trim.box(cx + nx * 0.05, cy + h * 0.5 + 0.11, cz + nz * 0.05, w + 0.30, 0.10, frameD + 0.10, shadeColor(colors.trim, 1.04), { yaw });
  if (styleFlags.useKeystone) {
    pools.accent.box(cx + nx * 0.08, cy + h * 0.5 + 0.08, cz + nz * 0.08, 0.22, 0.24, frameD + 0.14, colors.accentStone, { yaw });
  }

  // Mullions & transoms
  pools.metal.box(cx - nx * 0.03, cy, cz - nz * 0.03, 0.045, h - frameT, 0.075, colors.iron, { yaw });
  pools.metal.box(cx - nx * 0.03, cy + h * 0.14, cz - nz * 0.03, w - frameT, 0.04, 0.075, colors.iron, { yaw });
  if (w > 1.55) {
    pools.metal.box(cx + tx * (-w * 0.22) - nx * 0.03, cy, cz + tz * (-w * 0.22) - nz * 0.03, 0.032, h - frameT, 0.06, colors.iron, { yaw });
    pools.metal.box(cx + tx * (w * 0.22) - nx * 0.03, cy, cz + tz * (w * 0.22) - nz * 0.03, 0.032, h - frameT, 0.06, colors.iron, { yaw });
  }

  // Optional wrought-iron balcony or Juliet railing
  if (opts.balcony) {
    const balD = opts.balconyDepth ?? 0.58;
    const balW = w + 0.34;
    const balY = cy - h * 0.5 - 0.08;
    // Slab & brackets
    pools.trim.box(cx + nx * (balD * 0.5), balY, cz + nz * (balD * 0.5), balW, 0.12, balD, shadeColor(colors.trim, 0.90), { yaw });
    for (const side of [-0.36, 0.36]) {
      pools.trim.box(
        cx + tx * (balW * side) + nx * (balD * 0.38),
        balY - 0.16,
        cz + tz * (balW * side) + nz * (balD * 0.38),
        0.13,
        0.24,
        balD * 0.72,
        shadeColor(colors.trim, 0.84),
        { yaw }
      );
    }
    // Wrought-iron top/bottom rails and balusters
    const railH = 0.94;
    const frontX = cx + nx * (balD - 0.04);
    const frontZ = cz + nz * (balD - 0.04);
    pools.metal.box(frontX, balY + railH, frontZ, balW - 0.04, 0.055, 0.055, colors.iron, { yaw });
    pools.metal.box(frontX, balY + 0.12, frontZ, balW - 0.04, 0.04, 0.04, colors.iron, { yaw });
    const barCount = Math.max(5, Math.round(balW / 0.17));
    for (let i = 0; i <= barCount; i++) {
      const f = (i / barCount - 0.5) * (balW - 0.10);
      pools.metal.cyl(frontX + tx * f, balY + 0.12, frontZ + tz * f, 0.016, 0.016, railH - 0.12, 6, colors.iron);
    }
    // Side rails
    for (const sgn of [-1, 1]) {
      const sx = cx + tx * (sgn * (balW * 0.5 - 0.04)) + nx * (balD * 0.5);
      const sz = cz + tz * (sgn * (balW * 0.5 - 0.04)) + nz * (balD * 0.5);
      pools.metal.box(sx, balY + railH, sz, 0.05, 0.055, balD, colors.iron, { yaw });
      pools.metal.box(sx, balY + 0.12, sz, 0.04, 0.04, balD, colors.iron, { yaw });
      for (let j = 1; j <= 2; j++) {
        const dOff = (j / 3) * balD;
        pools.metal.cyl(cx + tx * (sgn * (balW * 0.5 - 0.04)) + nx * dOff, balY + 0.12, cz + tz * (sgn * (balW * 0.5 - 0.04)) + nz * dOff, 0.015, 0.015, railH - 0.12, 6, colors.iron);
      }
    }
  } else if (opts.grille) {
    const grilleD = 0.09;
    const gx = cx + nx * grilleD;
    const gz = cz + nz * grilleD;
    pools.metal.box(gx, cy + h * 0.42, gz, w + 0.06, 0.032, 0.032, colors.iron, { yaw });
    pools.metal.box(gx, cy - h * 0.42, gz, w + 0.06, 0.032, 0.032, colors.iron, { yaw });
    const bars = Math.max(3, Math.round(w / 0.24));
    for (let i = 0; i <= bars; i++) {
      const f = (i / bars - 0.5) * (w - 0.06);
      pools.metal.cyl(gx + tx * f, cy - h * 0.42, gz + tz * f, 0.013, 0.013, h * 0.84, 6, colors.iron);
    }
  }

  // Optional warm brass shutter / accent band for commercial or modern bays
  if (opts.louvers) {
    for (const sgn of [-1, 1]) {
      const lx = cx + tx * (sgn * (w * 0.5 + 0.16)) + nx * 0.07;
      const lz = cz + tz * (sgn * (w * 0.5 + 0.16)) + nz * 0.07;
      pools.wood.box(lx, cy, lz, 0.22, h, 0.045, colors.wood, { yaw });
    }
  }
}

function build() {
  const entry = loadEntry();
  const rng = mulberry32(hashString(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));
  const isCommercial = /comercial/i.test(String(entry.architecturalStyle || ""));

  const pal = (entry.paletteHexes || []).map((h) => sanitizeWarmHex(h, "#C88A5A"));
  const wallHex = pal[0] || "#91877B";
  const trimHex = pal[1] || "#E8DDD0";
  const accentHex = pal[2] || "#C88A5A";
  const baseHex = pal[3] || "#D9C3A8";
  const darkHex = pal[4] || "#5B4A3F";
  const uiHex = sanitizeWarmHex(entry.uiAccentHex, "#D8914E");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matWall = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.78, metallicFactor: 0.04 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Obsidian_Glass", { roughnessFactor: 0.18, metallicFactor: 0.35 });
  const matWood = scene.addMaterial("Warm_Cedar_Wood", { roughnessFactor: 0.68, metallicFactor: 0.05 });
  const matRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matBronze = scene.addMaterial("Bronze_Solar", { roughnessFactor: 0.32, metallicFactor: 0.72 });
  const matFoliage = scene.addMaterial("Foliage_Canopy", { roughnessFactor: 0.84, metallicFactor: 0.0 });
  const matAmber = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.52, 0.14],
  });

  const colors = {
    wall: hexToLinear(wallHex),
    wallUpper: shadeColor(hexToLinear(wallHex), 1.07),
    wallRecess: shadeColor(hexToLinear(wallHex), 0.88),
    trim: hexToLinear(trimHex),
    accentStone: hexToLinear(accentHex),
    plinth: hexToLinear(baseHex),
    iron: hexToLinear("#2A2624"),
    glass: hexToLinear("#2A231E"),
    wood: hexToLinear(darkHex),
    concrete: hexToLinear("#A8A095"),
    curb: hexToLinear("#BDB4A6"),
    roof: isCommercial ? hexToLinear("#D8CFC2") : hexToLinear("#B65E3F"),
    parapet: shadeColor(hexToLinear(trimHex), 0.95),
    bronze: hexToLinear("#6B4E35"),
    solarCell: hexToLinear("#2B231D"),
    tinaco: hexToLinear("#3B332C"),
    trunk: hexToLinear("#4A3423"),
    foliage: hexToLinear("#2D6A4F"),
    soil: hexToLinear("#4A3A2B"),
    amber: hexToLinear("#FFB74D"),
    uiAccent: hexToLinear(uiHex),
  };

  // Layout dimensions fitted cleanly inside declared widthX x heightY x depthZ
  const sidewalkH = 0.16;
  const frontSetback = clamp(D * 0.14, 1.05, 1.85);
  const sideSetback = 0.35;
  const bldgW = Math.max(4.4, W - sideSetback * 2);
  const bldgD = Math.max(4.2, D - frontSetback - 0.35);
  const bldgCenterZ = -frontSetback * 0.5;
  const frontFacadeZ = bldgCenterZ + bldgD * 0.5;
  const backFacadeZ = bldgCenterZ - bldgD * 0.5;
  const halfBW = bldgW * 0.5;

  const parapetH = clamp(H * 0.11, 0.72, 1.05);
  const slabY = H - parapetH;
  const wallBottomY = sidewalkH;
  const wallTotalH = slabY - wallBottomY;
  const floorH = wallTotalH / floors;

  // Entrance doorway dimensions (hollow & walkable)
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(2.8 + rng() * 0.45, 2.6, Math.min(3.5, bldgW * 0.42));
  const portalH = clamp(Math.max(3.2, floorH * 0.90), 3.2, slabY - sidewalkH - 0.38);
  const vestD = Math.min(4.8, bldgD * 0.45);
  const wallT = 0.42;

  const styleFlags = {
    useKeystone: !isCommercial && rng() > 0.35,
    useArcade: isCommercial && bldgW >= 10.0,
    hasUpperStepback: rng() > 0.45 && bldgD >= 9.0,
    hasPergola: rng() > 0.42 && bldgW >= 9.5,
  };

  // --- 1. banqueta_016m_curb ---
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const bpConc = createPrimPool(grpBanqueta, matConcrete, "bq_conc");
  const bpCurb = createPrimPool(grpBanqueta, matCantera, "bq_curb");
  const bpMetal = createPrimPool(grpBanqueta, matIron, "bq_metal");
  const bpWood = createPrimPool(grpBanqueta, matWood, "bq_wood");
  const bpLeaf = createPrimPool(grpBanqueta, matFoliage, "bq_leaf");
  const bpAmber = createPrimPool(grpBanqueta, matAmber, "bq_amber");

  // Full footprint base sidewalk slab at Y = [0.000, 0.160]
  bpConc.box(0, sidewalkH * 0.5, 0, W, sidewalkH, D, colors.concrete);
  // Subtle paving expansion joints along +Z street front
  const frontZoneZ0 = frontFacadeZ;
  const frontZoneZ1 = D * 0.5;
  const frontZoneD = Math.max(0.4, frontZoneZ1 - frontZoneZ0);
  const curbZ = frontZoneZ1 - 0.09;
  bpCurb.box(0, sidewalkH * 0.5 + 0.005, curbZ, W, sidewalkH + 0.01, 0.18, colors.curb);
  // Beveled top edge on curb
  bpCurb.box(0, sidewalkH + 0.02, curbZ - 0.02, W - 0.04, 0.03, 0.12, shadeColor(colors.curb, 1.05));

  // Paving stone bands along sidewalk
  const tileCount = Math.max(4, Math.floor(W / 1.4));
  const tileW = W / tileCount;
  for (let i = 0; i < tileCount; i++) {
    const tx = -W * 0.5 + (i + 0.5) * tileW;
    const isEntry = Math.abs(tx) < portalW * 0.6;
    const col = isEntry ? shadeColor(colors.plinth, 0.96) : shadeColor(colors.concrete, (i % 2 === 0) ? 1.03 : 0.97);
    bpConc.box(tx, sidewalkH + 0.008, (frontZoneZ0 + curbZ) * 0.5, tileW - 0.05, 0.016, Math.max(0.25, frontZoneD - 0.20), col);
  }

  // Side curb accents
  for (const sgn of [-1, 1]) {
    bpCurb.box(sgn * (W * 0.5 - 0.08), sidewalkH * 0.5, 0, 0.16, sidewalkH, D - 0.18, shadeColor(colors.curb, 0.95));
  }

  // Off-axis planter pits & sculpted trees (strictly clear of entrance_main!)
  const planterOffsetX = Math.max(portalW * 0.5 + 1.35, bldgW * 0.34);
  const planterZ = clamp(frontFacadeZ + frontZoneD * 0.56, frontFacadeZ + 0.48, D * 0.5 - 0.42);
  const planterSides = W >= 9.0 ? [-1, 1] : [rng() > 0.5 ? 1 : -1];
  for (const sgn of planterSides) {
    const px = sgn * Math.min(planterOffsetX, W * 0.5 - 0.85);
    if (Math.abs(px) < portalW * 0.5 + 0.72) continue;
    bpCurb.box(px, sidewalkH + 0.11, planterZ, 0.96, 0.22, 0.78, shadeColor(colors.trim, 0.92));
    bpWood.box(px, sidewalkH + 0.20, planterZ, 0.78, 0.06, 0.60, colors.soil);
    bpLeaf.tree(px, sidewalkH + 0.20, planterZ, 1, 0.3, clamp(2.8 + rng() * 0.9, 2.5, 3.8), colors.trunk, colors.foliage, {
      seed: hashString(entry.id + "_tree_" + sgn),
      canopyLatSegs: 5,
      canopyLonSegs: 7,
      trunkSegs: 6,
    });
  }

  // Bollards flanking entry apron
  for (const sgn of [-1, 1]) {
    const bx = sgn * (portalW * 0.5 + 0.55);
    if (Math.abs(bx) < W * 0.5 - 0.35) {
      bpMetal.cyl(bx, sidewalkH, curbZ - 0.28, 0.075, 0.06, 0.72, 10, colors.iron);
      bpAmber.cyl(bx, sidewalkH + 0.64, curbZ - 0.28, 0.064, 0.064, 0.06, 10, colors.amber);
      bpMetal.cyl(bx, sidewalkH + 0.70, curbZ - 0.28, 0.068, 0.04, 0.06, 10, colors.iron);
    }
  }

  // Street lamp on corner of sidewalk
  const lampX = (rng() > 0.5 ? 1 : -1) * Math.min(W * 0.5 - 0.45, Math.max(portalW * 0.5 + 1.8, W * 0.42));
  const lampZ = curbZ - 0.28;
  bpMetal.cyl(lampX, sidewalkH, lampZ, 0.095, 0.055, 3.4, 8, colors.iron);
  bpMetal.cyl(lampX, sidewalkH, lampZ, 0.14, 0.11, 0.42, 8, colors.iron);
  bpMetal.box(lampX, sidewalkH + 3.42, lampZ - 0.18, 0.07, 0.07, 0.42, colors.iron);
  bpAmber.sphere(lampX, sidewalkH + 3.26, lampZ - 0.34, 0.11, 0.14, 0.11, 6, 8, colors.amber);
  bpMetal.cyl(lampX, sidewalkH + 3.38, lampZ - 0.34, 0.16, 0.03, 0.12, 8, colors.iron);

  // --- 2. primary_building_mass ---
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mpWall = createPrimPool(grpMass, matWall, "pm_wall");
  const mpTrim = createPrimPool(grpMass, matCantera, "pm_trim");
  const mpAcc = createPrimPool(grpMass, matCantera, "pm_acc");

  // Rear solid core behind vestibule depth so doorway is 100% hollow & walkable
  const rearCoreD = Math.max(1.2, bldgD - vestD);
  const rearCoreZ = backFacadeZ + rearCoreD * 0.5;
  mpWall.box(0, wallBottomY + wallTotalH * 0.5, rearCoreZ, bldgW, wallTotalH, rearCoreD, colors.wall);

  // Side walls wrapping the vestibule zone (from back of vestibule to front facade)
  const vestCenterZ = frontFacadeZ - vestD * 0.5;
  const sideWingW = Math.max(0.4, (bldgW - portalW) * 0.5);
  for (const sgn of [-1, 1]) {
    const wx = sgn * (portalW * 0.5 + sideWingW * 0.5);
    mpWall.box(wx, wallBottomY + wallTotalH * 0.5, vestCenterZ, sideWingW, wallTotalH, vestD, colors.wall);
  }

  // Front ground-floor lintel/spandrel directly above the hollow portal
  const spandrelH = Math.max(0.25, wallTotalH - portalH);
  mpWall.box(0, wallBottomY + portalH + spandrelH * 0.5, vestCenterZ, portalW, spandrelH, vestD, colors.wallUpper);

  // Plinth dado band split around doorway on +Z front, continuous on sides and rear
  const plinthH = 0.92;
  for (const sgn of [-1, 1]) {
    const px = sgn * (portalW * 0.5 + sideWingW * 0.5);
    mpTrim.box(px, wallBottomY + plinthH * 0.5, frontFacadeZ + 0.03, sideWingW + 0.04, plinthH, 0.08, colors.plinth);
  }
  mpTrim.box(-halfBW - 0.03, wallBottomY + plinthH * 0.5, bldgCenterZ, 0.08, plinthH, bldgD + 0.04, colors.plinth);
  mpTrim.box(halfBW + 0.03, wallBottomY + plinthH * 0.5, bldgCenterZ, 0.08, plinthH, bldgD + 0.04, colors.plinth);
  mpTrim.box(0, wallBottomY + plinthH * 0.5, backFacadeZ - 0.03, bldgW + 0.08, plinthH, 0.08, colors.plinth);

  // Stepped architectural massing / upper floor accent bands
  const upperBandY = wallBottomY + floorH;
  if (floors >= 2) {
    mpAcc.box(0, upperBandY + (wallTotalH - floorH) * 0.5, frontFacadeZ + 0.025, bldgW - 0.4, wallTotalH - floorH - 0.12, 0.05, shadeColor(colors.accentStone, 0.96));
    // Subtle corner projecting piers
    for (const sgn of [-1, 1]) {
      mpTrim.box(sgn * (halfBW - 0.24), wallBottomY + wallTotalH * 0.5, frontFacadeZ + 0.08, 0.52, wallTotalH, 0.18, colors.trim);
      mpTrim.box(sgn * (halfBW - 0.24), wallBottomY + wallTotalH * 0.5, backFacadeZ - 0.08, 0.52, wallTotalH, 0.18, shadeColor(colors.trim, 0.92));
    }
  }

  // Optional subtle upper stepped volume for modernist silhouette richness
  if (styleFlags.hasUpperStepback) {
    const stepW = bldgW * 0.58;
    const stepD = bldgD * 0.42;
    mpWall.box(0, slabY + 0.22, backFacadeZ + stepD * 0.5 + 0.6, stepW, 0.44, stepD, shadeColor(colors.wallUpper, 0.96));
  }

  // --- 3. street_facade_windows ---
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wPools = {
    trim: createPrimPool(grpWin, matCantera, "win_trim"),
    accent: createPrimPool(grpWin, matCantera, "win_acc"),
    metal: createPrimPool(grpWin, matIron, "win_metal"),
    glass: createPrimPool(grpWin, matGlass, "win_glass"),
    wood: createPrimPool(grpWin, matWood, "win_wood"),
  };

  // Stringcourse & cornice bands across +Z front (above doorway) and sides
  for (let f = 1; f < floors; f++) {
    const cy = wallBottomY + f * floorH;
    wPools.trim.box(0, cy, frontFacadeZ + 0.11, bldgW + 0.22, 0.22, 0.26, colors.trim);
    wPools.trim.box(0, cy - 0.12, frontFacadeZ + 0.07, bldgW + 0.12, 0.10, 0.16, colors.accentStone);
    for (const sgn of [-1, 1]) {
      wPools.trim.box(sgn * (halfBW + 0.08), cy, bldgCenterZ, 0.18, 0.20, bldgD + 0.12, shadeColor(colors.trim, 0.94));
    }
  }
  // Top facade cornice molding
  wPools.trim.box(0, slabY, frontFacadeZ + 0.18, bldgW + 0.44, 0.26, 0.40, shadeColor(colors.trim, 1.03));
  wPools.trim.box(0, slabY - 0.16, frontFacadeZ + 0.10, bldgW + 0.28, 0.12, 0.22, colors.accentStone);

  // Front pilasters split around entrance_main on ground floor
  const baySpacing = clamp(bldgW / Math.max(3, Math.round(bldgW / 3.4)), 2.5, 4.2);
  const frontHalf = halfBW - 0.65;
  for (const sgn of [-1, 1]) {
    const px = sgn * (portalW * 0.5 + 0.34);
    if (Math.abs(px) < frontHalf) {
      wPools.trim.box(px, wallBottomY + wallTotalH * 0.5, frontFacadeZ + 0.09, 0.32, wallTotalH, 0.16, colors.trim);
    }
  }

  // Front (+Z) windows per floor
  for (let f = 0; f < floors; f++) {
    const fy = wallBottomY + f * floorH + floorH * 0.53;
    const winH = clamp(floorH * (isCommercial && f === 0 ? 0.62 : 0.54), 1.35, 2.25);
    if (f === 0) {
      // Ground floor: windows strictly inside left/right bays outside entrance_main
      for (const sgn of [-1, 1]) {
        const bayStart = portalW * 0.5 + 0.65;
        const bayEnd = halfBW - 0.65;
        const avail = bayEnd - bayStart;
        if (avail >= 1.15) {
          const n = Math.max(1, Math.floor(avail / 2.6));
          for (let i = 0; i < n; i++) {
            const wx = sgn * (bayStart + ((i + 0.5) / n) * avail);
            const winW = clamp((avail / n) * (isCommercial ? 0.72 : 0.54), 1.0, 2.0);
            buildWindowUnit(wPools, wx, fy, frontFacadeZ + 0.04, winW, winH, "+Z", styleFlags, colors, {
              grille: !isCommercial,
              louvers: rng() > 0.55,
            });
          }
        }
      }
    } else {
      // Upper floors: rhythmic bays across entire facade including above entrance_main
      const nCols = Math.max(2, Math.floor((bldgW - 1.6) / 3.0));
      const span = bldgW - 2.2;
      for (let i = 0; i < nCols; i++) {
        const wx = nCols === 1 ? 0 : -span * 0.5 + (i / (nCols - 1)) * span;
        const winW = clamp((span / Math.max(1, nCols)) * 0.48, 1.15, 2.05);
        const isCenter = Math.abs(wx) < 0.8;
        buildWindowUnit(wPools, wx, fy, frontFacadeZ + 0.04, winW, winH, "+Z", styleFlags, colors, {
          balcony: isCenter || (!isCommercial && i % 2 === 0) || (nCols <= 3),
          balconyDepth: isCenter ? 0.66 : 0.52,
          louvers: !isCenter && rng() > 0.5,
        });
      }
    }
  }

  // Side (+X, -X) and rear (-Z) fenestration for 360-degree richness
  const sideCols = Math.max(1, Math.floor((bldgD - 2.4) / 3.6));
  const sideSpan = Math.max(1.5, bldgD - 3.6);
  for (let f = 0; f < floors; f++) {
    const fy = wallBottomY + f * floorH + floorH * 0.54;
    const winH = clamp(floorH * 0.48, 1.2, 1.85);
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < sideCols; i++) {
        const wz = sideCols === 1 ? bldgCenterZ : (bldgCenterZ - sideSpan * 0.5 + (i / (sideCols - 1)) * sideSpan);
        // Avoid overlapping the front vestibule cutout wall area
        if (wz > frontFacadeZ - vestD + 0.5 && Math.abs(sideWingW) < 1.2) continue;
        buildWindowUnit(wPools, sgn * (halfBW + 0.03), fy, wz, 1.25, winH, sgn > 0 ? "+X" : "-X", styleFlags, colors, {
          grille: f === 0,
          balcony: false,
        });
      }
    }
    const backCols = Math.max(1, Math.floor((bldgW - 2.4) / 3.8));
    const backSpan = Math.max(1.5, bldgW - 3.6);
    for (let i = 0; i < backCols; i++) {
      const wx = backCols === 1 ? 0 : (-backSpan * 0.5 + (i / (backCols - 1)) * backSpan);
      buildWindowUnit(wPools, wx, fy, backFacadeZ - 0.03, 1.25, winH, "-Z", styleFlags, colors, {
        grille: f === 0,
      });
    }
  }

  // --- 4. entrance_main (open walkable hollow vestibule aligned to +Z) ---
  const grpEnt = scene.createMeshGroup("entrance_main");
  const eTrim = createPrimPool(grpEnt, matCantera, "ent_trim");
  const eWall = createPrimPool(grpEnt, matWall, "ent_wall");
  const eWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const eMetal = createPrimPool(grpEnt, matIron, "ent_metal");
  const eAmber = createPrimPool(grpEnt, matAmber, "ent_amber");
  const eConc = createPrimPool(grpEnt, matConcrete, "ent_conc");

  // Sculpted stone jambs flanking doorway
  const jambW = 0.28;
  const jambD = 0.42;
  for (const sgn of [-1, 1]) {
    const jx = sgn * (portalW * 0.5 + jambW * 0.5 - 0.06);
    eTrim.box(jx, wallBottomY + portalH * 0.5, frontFacadeZ + 0.06, jambW, portalH, jambD, colors.trim);
    eTrim.box(jx, wallBottomY + 0.35, frontFacadeZ + 0.10, jambW + 0.08, 0.70, jambD + 0.08, shadeColor(colors.plinth, 0.92));
    eTrim.box(jx, wallBottomY + portalH - 0.12, frontFacadeZ + 0.10, jambW + 0.12, 0.24, jambD + 0.10, shadeColor(colors.trim, 1.05));
  }

  // Lintel & cantilevered marquee canopy over doorway
  const canopyD = clamp(frontSetback * 0.68, 0.75, 1.25);
  eTrim.box(0, wallBottomY + portalH + 0.16, frontFacadeZ + 0.08, portalW + jambW * 2 + 0.24, 0.34, jambD + 0.12, colors.trim);
  eMetal.box(0, wallBottomY + portalH + 0.34, frontFacadeZ + canopyD * 0.5, portalW + 0.92, 0.11, canopyD, colors.iron);
  eWood.box(0, wallBottomY + portalH + 0.27, frontFacadeZ + canopyD * 0.5, portalW + 0.78, 0.05, canopyD - 0.08, colors.wood);
  // Subtle warm OLED accent trim strip on marquee front
  eAmber.box(0, wallBottomY + portalH + 0.34, frontFacadeZ + canopyD + 0.01, portalW + 0.60, 0.045, 0.03, colors.uiAccent);

  // Interior vestibule shell (floor, ceiling, side walls, back wall — completely hollow & walkable!)
  eConc.box(0, wallBottomY + 0.02, frontFacadeZ - vestD * 0.5, portalW, 0.04, vestD, shadeColor(colors.plinth, 0.88));
  eTrim.box(0, wallBottomY + portalH - 0.04, frontFacadeZ - vestD * 0.5, portalW, 0.08, vestD, shadeColor(colors.trim, 0.82));
  for (const sgn of [-1, 1]) {
    eWall.box(sgn * (portalW * 0.5 - 0.04), wallBottomY + portalH * 0.5, frontFacadeZ - vestD * 0.5, 0.08, portalH, vestD, shadeColor(colors.wallRecess, 0.86));
    eWood.box(sgn * (portalW * 0.5 - 0.085), wallBottomY + 0.55, frontFacadeZ - vestD * 0.5, 0.04, 1.1, vestD - 0.2, colors.wood);
  }
  // Recessed interior wooden double-door backdrop at rear of vestibule
  const backDoorZ = frontFacadeZ - vestD + 0.08;
  eWall.box(0, wallBottomY + portalH * 0.5, backDoorZ - 0.06, portalW, portalH, 0.12, shadeColor(colors.wallRecess, 0.78));
  eWood.box(-portalW * 0.20, wallBottomY + 1.25, backDoorZ + 0.04, portalW * 0.38, 2.5, 0.08, colors.wood);
  eWood.box(portalW * 0.20, wallBottomY + 1.25, backDoorZ + 0.04, portalW * 0.38, 2.5, 0.08, shadeColor(colors.wood, 0.94));
  eMetal.cyl(-0.14, wallBottomY + 1.05, backDoorZ + 0.11, 0.03, 0.03, 0.36, 8, colors.bronze);
  eMetal.cyl(0.14, wallBottomY + 1.05, backDoorZ + 0.11, 0.03, 0.03, 0.36, 8, colors.bronze);

  // Warm-amber sconces flanking entry and interior ceiling pendant
  for (const sgn of [-1, 1]) {
    const sx = sgn * (portalW * 0.5 + 0.42);
    const sy = wallBottomY + 2.25;
    eMetal.box(sx, sy, frontFacadeZ + 0.10, 0.12, 0.28, 0.14, colors.iron);
    eAmber.box(sx, sy, frontFacadeZ + 0.16, 0.09, 0.20, 0.08, colors.amber);
  }
  eMetal.cyl(0, wallBottomY + portalH - 0.45, frontFacadeZ - vestD * 0.48, 0.02, 0.02, 0.42, 6, colors.iron);
  eAmber.sphere(0, wallBottomY + portalH - 0.50, frontFacadeZ - vestD * 0.48, 0.15, 0.11, 0.15, 6, 8, colors.amber);

  // --- 5. azotea_roof_parapet ---
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rSlab = createPrimPool(grpRoof, matRoof, "rf_slab");
  const rPar = createPrimPool(grpRoof, matCantera, "rf_par");
  const rBronze = createPrimPool(grpRoof, matBronze, "rf_bronze");
  const rMetal = createPrimPool(grpRoof, matIron, "rf_metal");
  const rWood = createPrimPool(grpRoof, matWood, "rf_wood");

  // Waterproof rooftop slab
  rSlab.box(0, slabY + 0.08, bldgCenterZ, bldgW - 0.16, 0.16, bldgD - 0.16, colors.roof);

  // Perimeter parapet walls with stepped coping
  const pThick = 0.28;
  const pCenterY = slabY + parapetH * 0.5;
  rPar.box(0, pCenterY, frontFacadeZ - pThick * 0.5, bldgW, parapetH, pThick, colors.parapet);
  rPar.box(0, pCenterY, backFacadeZ + pThick * 0.5, bldgW, parapetH, pThick, shadeColor(colors.parapet, 0.92));
  rPar.box(-halfBW + pThick * 0.5, pCenterY, bldgCenterZ, pThick, parapetH, bldgD - pThick * 2, shadeColor(colors.parapet, 0.95));
  rPar.box(halfBW - pThick * 0.5, pCenterY, bldgCenterZ, pThick, parapetH, bldgD - pThick * 2, shadeColor(colors.parapet, 0.95));

  // Coping caps
  rPar.box(0, slabY + parapetH + 0.05, frontFacadeZ - pThick * 0.5, bldgW + 0.12, 0.10, pThick + 0.12, shadeColor(colors.trim, 1.04));
  rPar.box(0, slabY + parapetH + 0.05, backFacadeZ + pThick * 0.5, bldgW + 0.12, 0.10, pThick + 0.12, shadeColor(colors.trim, 0.96));
  rPar.box(-halfBW + pThick * 0.5, slabY + parapetH + 0.05, bldgCenterZ, pThick + 0.12, 0.10, bldgD + 0.04, shadeColor(colors.trim, 0.98));
  rPar.box(halfBW - pThick * 0.5, slabY + parapetH + 0.05, bldgCenterZ, pThick + 0.12, 0.10, bldgD + 0.04, shadeColor(colors.trim, 0.98));

  // Stepped front parapet pediment accent
  rPar.box(0, slabY + parapetH + 0.18, frontFacadeZ - pThick * 0.5, Math.min(portalW + 1.8, bldgW * 0.55), 0.28, pThick + 0.08, colors.accentStone);

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(bldgW * 0.24, 1.8, 3.0);
  const bhD = clamp(bldgD * 0.24, 1.8, 2.8);
  const bhH = 1.65;
  const bhX = -halfBW + bhW * 0.5 + 0.75;
  const bhZ = backFacadeZ + bhD * 0.5 + 0.75;
  rPar.box(bhX, slabY + bhH * 0.5 + 0.14, bhZ, bhW, bhH, bhD, shadeColor(colors.wall, 0.94));
  rPar.box(bhX, slabY + bhH + 0.20, bhZ, bhW + 0.22, 0.14, bhD + 0.22, colors.trim);
  rWood.box(bhX + bhW * 0.5 + 0.02, slabY + 0.85, bhZ, 0.06, 1.45, 0.78, colors.wood);

  // Lathed Tinaco water tank on metal stand
  const tkX = halfBW - Math.min(1.6, bldgW * 0.22);
  const tkZ = backFacadeZ + Math.min(1.6, bldgD * 0.24);
  const standH = 0.58;
  rMetal.box(tkX, slabY + standH + 0.14, tkZ, 0.96, 0.06, 0.96, colors.iron);
  for (const dx of [-0.40, 0.40]) {
    for (const dz of [-0.40, 0.40]) {
      rMetal.cyl(tkX + dx, slabY + 0.14, tkZ + dz, 0.035, 0.035, standH, 6, colors.iron);
    }
  }
  rMetal.lathe(tkX, slabY + standH + 0.17, tkZ, [
    [0.01, 0.0],
    [0.44, 0.0],
    [0.46, 0.18],
    [0.46, 0.92],
    [0.36, 1.08],
    [0.18, 1.16],
    [0.18, 1.24],
    [0.01, 1.24],
  ], 14, colors.tinaco);

  // Solar water heater panels (warm bronze/obsidian frame — zero cool-blue!)
  const solX = clamp(tkX - 2.1, -halfBW + bhW + 1.5, halfBW - 1.2);
  const solZ = bldgCenterZ - bldgD * 0.08;
  if (bldgW >= 7.5 && bldgD >= 5.5) {
    rMetal.cyl(solX - 0.55, slabY + 0.14, solZ - 0.35, 0.03, 0.03, 0.68, 6, colors.iron);
    rMetal.cyl(solX + 0.55, slabY + 0.14, solZ - 0.35, 0.03, 0.03, 0.68, 6, colors.iron);
    rMetal.cyl(solX - 0.55, slabY + 0.14, solZ + 0.35, 0.03, 0.03, 0.28, 6, colors.iron);
    rMetal.cyl(solX + 0.55, slabY + 0.14, solZ + 0.35, 0.03, 0.03, 0.28, 6, colors.iron);
    rBronze.box(solX, slabY + 0.58, solZ, 1.48, 0.08, 0.96, colors.bronze);
    rMetal.box(solX, slabY + 0.63, solZ, 1.34, 0.04, 0.82, colors.solarCell);
    rBronze.cyl(solX - 0.65, slabY + 0.82, solZ - 0.38, 0.16, 0.16, 1.30, 10, colors.bronze);
  }

  // Screened HVAC condenser unit
  const hvacX = clamp(bhX + bhW * 0.5 + 1.25, -halfBW + 1.2, halfBW - 1.2);
  const hvacZ = backFacadeZ + 1.25;
  rMetal.box(hvacX, slabY + 0.48, hvacZ, 1.05, 0.68, 0.72, shadeColor(colors.concrete, 0.72));
  rMetal.cyl(hvacX, slabY + 0.82, hvacZ, 0.26, 0.26, 0.05, 12, colors.iron);
  // Louver screen around HVAC
  rWood.box(hvacX, slabY + 0.56, hvacZ + 0.52, 1.32, 0.84, 0.06, colors.wood);
  rWood.box(hvacX + 0.66, slabY + 0.56, hvacZ, 0.06, 0.84, 1.02, colors.wood);

  // Optional rooftop cedar pergola
  if (styleFlags.hasPergola) {
    const pgX = 0;
    const pgZ = frontFacadeZ - Math.min(2.1, bldgD * 0.26);
    const pgW = Math.min(4.2, bldgW * 0.42);
    const pgD = Math.min(2.2, bldgD * 0.28);
    for (const dx of [-pgW * 0.45, pgW * 0.45]) {
      for (const dz of [-pgD * 0.45, pgD * 0.45]) {
        rWood.box(pgX + dx, slabY + 1.02, pgZ + dz, 0.12, 1.76, 0.12, colors.wood);
      }
    }
    const slats = 6;
    for (let i = 0; i < slats; i++) {
      const f = (i / (slats - 1) - 0.5) * pgD;
      rWood.box(pgX, slabY + 1.92, pgZ + f, pgW, 0.09, 0.08, shadeColor(colors.wood, 1.08));
    }
  }


  // --- Architectural micro-detail pass (finials, dentil cornice, fluted entry columns, shrub accents) ---
  // Dentil cornice molding blocks along +Z front top cornice
  const dentilCount = Math.max(8, Math.floor(bldgW / 0.42));
  for (let i = 0; i < dentilCount; i++) {
    const dx = -halfBW + 0.30 + (i / (dentilCount - 1)) * (bldgW - 0.60);
    wPools.trim.box(dx, slabY - 0.14, frontFacadeZ + 0.22, 0.14, 0.14, 0.14, shadeColor(colors.trim, 0.90));
  }
  // Fluted neoclassical half-columns framing entrance_main
  for (const sgn of [-1, 1]) {
    const cx = sgn * (portalW * 0.5 + 0.22);
    const cz = frontFacadeZ + 0.22;
    eTrim.cyl(cx, wallBottomY + 0.48, cz, 0.125, 0.105, portalH - 0.62, 12, colors.trim, { flutes: 10, fluteDepth: 0.08 });
    eTrim.box(cx, wallBottomY + 0.24, cz, 0.34, 0.48, 0.34, shadeColor(colors.plinth, 0.92));
    eTrim.box(cx, wallBottomY + portalH - 0.06, cz, 0.36, 0.18, 0.36, shadeColor(colors.trim, 1.06));
  }
  // Sculpted lathed rooftop parapet urn finials at front corners
  for (const sgn of [-1, 1]) {
    const fx = sgn * (halfBW - 0.22);
    const fz = frontFacadeZ - pThick * 0.5;
    rPar.lathe(fx, slabY + parapetH + 0.10, fz, [
      [0.01, 0.0],
      [0.14, 0.0],
      [0.10, 0.08],
      [0.16, 0.20],
      [0.13, 0.32],
      [0.08, 0.40],
      [0.01, 0.44],
    ], 12, shadeColor(colors.trim, 1.02));
  }
  // Extra sidewalk accent shrub planters flanking the front bays
  for (const sgn of [-1, 1]) {
    const sx = sgn * Math.min(halfBW - 0.72, portalW * 0.5 + 0.95);
    const sz = frontFacadeZ + 0.32;
    if (Math.abs(sx) > portalW * 0.5 + 0.58) {
      bpCurb.lathe(sx, sidewalkH, sz, [
        [0.01, 0.0],
        [0.18, 0.0],
        [0.24, 0.24],
        [0.26, 0.38],
        [0.21, 0.40],
        [0.01, 0.36],
      ], 12, shadeColor(colors.accentStone, 0.92));
      bpLeaf.sphere(sx, sidewalkH + 0.56, sz, 0.26, 0.24, 0.26, 8, 10, shadeColor(colors.foliage, 1.05));
      bpLeaf.sphere(sx + 0.09, sidewalkH + 0.64, sz - 0.06, 0.17, 0.16, 0.17, 7, 9, shadeColor(colors.foliage, 0.94));
      bpLeaf.sphere(sx - 0.09, sidewalkH + 0.62, sz + 0.06, 0.17, 0.16, 0.17, 7, 9, shadeColor(colors.foliage, 1.12));
    }
  }
  // Decorative terrace spheres / finial accents on rear corners
  for (const sgn of [-1, 1]) {
    const fx = sgn * (halfBW - 0.22);
    const fz = backFacadeZ + pThick * 0.5;
    rPar.sphere(fx, slabY + parapetH + 0.24, fz, 0.14, 0.16, 0.14, 8, 10, shadeColor(colors.trim, 0.96));
  }
  // Sculpted side-facade cornice dentils for 360-degree crispness
  const sideDentils = Math.max(6, Math.floor(bldgD / 0.85));
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < sideDentils; i++) {
      const dz = backFacadeZ + 0.45 + (i / (sideDentils - 1)) * (bldgD - 0.90);
      wPools.trim.box(sgn * (halfBW + 0.14), slabY - 0.10, dz, 0.12, 0.12, 0.16, shadeColor(colors.trim, 0.92));
    }
  }
  // Ornamental wrought-iron transom scroll bars over entrance_main
  for (let i = -3; i <= 3; i++) {
    const bx = i * (portalW * 0.11);
    eMetal.cyl(bx, wallBottomY + portalH - 0.42, frontFacadeZ + 0.10, 0.014, 0.014, 0.40, 8, colors.iron);
    eMetal.sphere(bx, wallBottomY + portalH - 0.22, frontFacadeZ + 0.10, 0.032, 0.032, 0.032, 6, 8, colors.bronze);
  }

  // --- Assemble Hierarchy ---
  const partNodes = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: partNodes,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
    isRoot: true,
  });

  const glbPath = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: uiHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontFacadeZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.resolve(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[${entry.id}] tris=${stats.triangles} kb=${stats.kb} minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`);
}

build();
