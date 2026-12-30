#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Generator — B0051: Bloque Real Vallarta Calle Johann Sebastián Bach #51
 * Wave 10 | Real Vallarta | Calle Johann Sebastián Bach | License: MIT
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
const SHARD_ID = "B0051";

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fallback;
  return "#" + clean.toUpperCase();
}

function createPrimPool(group, materialIndex, baseName, maxVerts = 46000) {
  const list = [];
  return {
    get(estVerts = 256) {
      let cur = list[list.length - 1];
      if (!cur || cur.vertexCount + estVerts > maxVerts) {
        cur = group.addPrimitive(materialIndex, `${baseName}_p${list.length}`);
        list.push(cur);
      }
      return cur;
    },
  };
}

function addWindowAssembly(pools, x, y, z, w, h, side, opts = {}) {
  const { trimColor, glassColor, metalColor, glowColor, hasBalcony, isGlow } = opts;
  const frameT = 0.11;
  const frameD = 0.22;
  const sillH = 0.12;
  const sillD = 0.30;
  const lintelH = 0.18;
  const rot = side === "+Z" ? 0 : side === "-Z" ? Math.PI : side === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const nx = Math.sin(rot);
  const nz = Math.cos(rot);
  const tx = Math.cos(rot);
  const tz = -Math.sin(rot);

  const p = (u, v, d) => [x + tx * u + nx * d, y + v, z + tz * u + nz * d];
  const stone = pools.stone.get(160);
  const glass = pools.glass.get(32);
  const metal = pools.metal.get(220);

  // Recessed glass pane
  const gc = p(0, 0, -0.09);
  if (side === "+Z" || side === "-Z") {
    glass.addBox(gc[0], gc[1], gc[2], w - 0.14, h - 0.14, 0.04, glassColor, { uvScale: 0.6 });
  } else {
    glass.addBox(gc[0], gc[1], gc[2], 0.04, h - 0.14, w - 0.14, glassColor, { uvScale: 0.6 });
  }

  // Optional warm interior glow strip behind glazing
  if (isGlow && pools.glow) {
    const gw = pools.glow.get(32);
    const glc = p(0, -h * 0.08, -0.065);
    if (side === "+Z" || side === "-Z") {
      gw.addBox(glc[0], glc[1], glc[2], (w - 0.32) * 0.65, (h - 0.36) * 0.62, 0.02, glowColor);
    } else {
      gw.addBox(glc[0], glc[1], glc[2], 0.02, (h - 0.36) * 0.62, (w - 0.32) * 0.65, glowColor);
    }
  }

  // Frame jambs, head, sill, lintel
  const addBar = (pool, u, v, d, bu, bv, bd, col) => {
    const c = p(u, v, d);
    if (side === "+Z" || side === "-Z") {
      pool.addBox(c[0], c[1], c[2], bu, bv, bd, col, { uvScale: 0.8 });
    } else {
      pool.addBox(c[0], c[1], c[2], bd, bv, bu, col, { uvScale: 0.8 });
    }
  };

  addBar(stone, -w * 0.5 + frameT * 0.5, 0, 0.04, frameT, h, frameD, trimColor);
  addBar(stone, w * 0.5 - frameT * 0.5, 0, 0.04, frameT, h, frameD, trimColor);
  addBar(stone, 0, h * 0.5 - frameT * 0.5, 0.05, w + 0.08, frameT, frameD, trimColor);
  addBar(stone, 0, h * 0.5 + lintelH * 0.45, 0.11, w + 0.28, lintelH, 0.28, shadeColor(trimColor, 1.04));
  addBar(stone, 0, -h * 0.5 - sillH * 0.5, 0.10, w + 0.24, sillH, sillD, shadeColor(trimColor, 0.94));

  // Mullions (herreria window grid)
  addBar(metal, 0, 0, -0.02, 0.05, h - 0.16, 0.05, metalColor);
  addBar(metal, 0, h * 0.14, -0.02, w - 0.16, 0.045, 0.05, metalColor);
  addBar(metal, 0, -h * 0.18, -0.02, w - 0.16, 0.045, 0.05, metalColor);

  // Subtle decorative louvers / shutter brackets on street front
  if (side === "+Z") {
    const louverCol = shadeColor(metalColor, 1.15);
    addBar(metal, -w * 0.5 - 0.09, 0, 0.07, 0.06, h - 0.10, 0.06, louverCol);
    addBar(metal, w * 0.5 + 0.09, 0, 0.07, 0.06, h - 0.10, 0.06, louverCol);
  }

  // Balcony with cantilevered stone slab, corbels, and wrought-iron herreria balusters
  if (hasBalcony) {
    const balW = w + 0.56;
    const balD = 0.72;
    const slabY = -h * 0.5 - 0.08;
    addBar(stone, 0, slabY, balD * 0.5, balW, 0.14, balD, shadeColor(trimColor, 0.96));
    addBar(stone, -balW * 0.34, slabY - 0.17, balD * 0.32, 0.16, 0.22, 0.44, shadeColor(trimColor, 0.88));
    addBar(stone, balW * 0.34, slabY - 0.17, balD * 0.32, 0.16, 0.22, 0.44, shadeColor(trimColor, 0.88));

    const railH = 0.96;
    const railBaseY = slabY + 0.07;
    const railTopY = railBaseY + railH;
    addBar(metal, 0, railTopY, balD - 0.05, balW - 0.06, 0.055, 0.055, metalColor);
    addBar(metal, 0, railBaseY + 0.10, balD - 0.05, balW - 0.06, 0.04, 0.04, metalColor);
    addBar(metal, -balW * 0.5 + 0.05, railTopY, balD * 0.5, 0.055, 0.055, balD - 0.06, metalColor);
    addBar(metal, balW * 0.5 - 0.05, railTopY, balD * 0.5, 0.055, 0.055, balD - 0.06, metalColor);

    const nPosts = Math.max(7, Math.floor((balW - 0.16) / 0.16));
    for (let i = 0; i <= nPosts; i++) {
      const u = -balW * 0.5 + 0.08 + ((balW - 0.16) * i) / nPosts;
      const postR = i === 0 || i === nPosts ? 0.042 : 0.024;
      addBar(metal, u, railBaseY + railH * 0.5, balD - 0.05, postR, railH, postR, metalColor);
    }
    for (const sgn of [-1, 1]) {
      const su = sgn * (balW * 0.5 - 0.05);
      for (let j = 1; j <= 3; j++) {
        const sd = (balD * j) / 4;
        addBar(metal, su, railBaseY + railH * 0.5, sd, 0.024, railH, 0.024, metalColor);
      }
    }
    // Ornamental herreria center bar
    addBar(metal, 0, railBaseY + railH * 0.52, balD - 0.05, balW - 0.14, 0.032, 0.032, shadeColor(metalColor, 1.25));
  }
}

function main() {
  const queuePath = path.resolve(__dirname, "../../WORK_QUEUE.json");
  const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const entry = queue.shards.find((s) => s.id === SHARD_ID);
  if (!entry) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);

  const rng = makeRng(hashSeed(entry.id));
  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");
  const pal = (entry.paletteHexes || []).map((c) => sanitizeHex(c));

  const bodyCol = hexToLinear(pal[0] || "#AE9383");
  const trimCol = hexToLinear(pal[1] || "#E8DDD0");
  const accentCol = hexToLinear(sanitizeHex(entry.uiAccentHex || pal[2] || "#D8914E"));
  const roofTerracotta = hexToLinear(pal[2] || "#C88A5A");
  const darkTrimCol = hexToLinear(pal[3] || "#4A443F");
  const woodBronzeCol = hexToLinear(pal[4] || "#5B4A3F");
  const concreteCol = hexToLinear("#B7AFA4");
  const curbDarkCol = hexToLinear("#8E867B");
  const soilCol = hexToLinear("#3B2D22");
  const trunkCol = hexToLinear("#4D3828");
  const leafCol = hexToLinear(rng() > 0.5 ? "#355E3B" : "#2D6A4F");
  const glassCol = hexToLinear("#22201D");
  const amberGlow = hexToLinear("#FFB74D");
  const tinacoCol = hexToLinear("#2B2623");
  const solarFrameCol = hexToLinear("#5C4632");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const matStone = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.94, metallicFactor: 0.0 });
  const matMetal = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.40, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Architectural_Glass", { roughnessFactor: 0.14, metallicFactor: 0.25 });
  const matRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.88, metallicFactor: 0.04 });
  const matFoliage = scene.addMaterial("Planter_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const matWood = scene.addMaterial("Entry_Wood_Bronze", { roughnessFactor: 0.58, metallicFactor: 0.18 });
  const matGlow = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.30,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.58, 0.20],
  });

  // Shared vertical layout
  const banqH = 0.16;
  const frontZ = D * 0.5;
  const backZ = -D * 0.5;
  const banqDepth = Math.min(2.6, Math.max(1.9, D * 0.16));
  const parapetH = Math.min(0.95, Math.max(0.68, H * 0.10));
  const roofY = H - parapetH;
  const usableH = roofY - banqH;
  const groundH = floors === 1 ? usableH : usableH * (isCommercial ? 0.54 : 0.52) / (floors === 2 ? 1.0 : 1.0 + (floors - 2) * 0.44);
  const upperFloorH = floors > 1 ? (usableH - groundH) / (floors - 1) : 0;

  // Entrance dimensions (always walkable!)
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(Math.min(3.4, W * 0.22), 2.6, 3.4);
  const portalH = clamp(groundH - 0.30, 3.2, Math.max(3.2, groundH - 0.25));
  const vestD = Math.min(4.8, D * 0.45);
  const wallT = 0.42;

  // ------------------------------------------------------------
  // 1. banqueta_016m_curb
  // ------------------------------------------------------------
  const grpBanq = scene.createMeshGroup("banqueta_016m_curb");
  const bpConc = createPrimPool(grpBanq, matConcrete, "banq_conc");
  const bpStone = createPrimPool(grpBanq, matStone, "banq_stone");
  const bpMetal = createPrimPool(grpBanq, matMetal, "banq_metal");
  const bpLeaf = createPrimPool(grpBanq, matFoliage, "banq_leaf");
  const bpGlow = createPrimPool(grpBanq, matGlow, "banq_glow");

  const sideApron = 0.55;
  const totBanqW = W + sideApron * 2;
  // Main sidewalk slab along +Z street front
  bpConc.get(40).addBox(0, banqH * 0.5, frontZ + banqDepth * 0.5, totBanqW, banqH, banqDepth, concreteCol, { uvScale: 0.45 });
  // Side perimeter aprons
  bpConc.get(80).addBox(-W * 0.5 - sideApron * 0.5, banqH * 0.5, 0, sideApron, banqH, D, shadeColor(concreteCol, 0.96), { uvScale: 0.45 });
  bpConc.get(80).addBox(W * 0.5 + sideApron * 0.5, banqH * 0.5, 0, sideApron, banqH, D, shadeColor(concreteCol, 0.96), { uvScale: 0.45 });
  // Beveled street curb edge
  bpStone.get(40).addBox(0, banqH * 0.5 - 0.01, frontZ + banqDepth + 0.09, totBanqW, banqH - 0.02, 0.18, curbDarkCol, { uvScale: 0.6 });
  bpStone.get(40).addBox(0, banqH - 0.015, frontZ + banqDepth + 0.02, totBanqW, 0.03, 0.08, shadeColor(curbDarkCol, 1.12), { uvScale: 0.6 });

  // Expansion joint score strips
  const nJoints = Math.max(3, Math.floor(totBanqW / 2.6));
  for (let i = 1; i < nJoints; i++) {
    const jx = -totBanqW * 0.5 + (totBanqW * i) / nJoints;
    bpStone.get(28).addBox(jx, banqH + 0.004, frontZ + banqDepth * 0.5, 0.04, 0.008, banqDepth - 0.08, shadeColor(curbDarkCol, 0.85));
  }

  // Entry apron accent tiles leading straight into entrance_main
  bpStone.get(32).addBox(0, banqH + 0.006, frontZ + banqDepth * 0.5, portalW + 0.8, 0.012, banqDepth - 0.14, shadeColor(trimCol, 0.92), { uvScale: 0.6 });

  // Protective bollards flanking entrance apron (clear of portalW)
  for (const sgn of [-1, 1]) {
    const bx = sgn * (portalW * 0.5 + 0.48);
    if (Math.abs(bx) < totBanqW * 0.48) {
      const bz = frontZ + banqDepth - 0.38;
      bpMetal.get(180).addCylinder(bx, banqH, bz, 0.09, 0.075, 0.82, 12, darkTrimCol);
      bpMetal.get(120).addCylinder(bx, banqH + 0.82, bz, 0.08, 0.05, 0.08, 12, accentCol);
      bpGlow.get(80).addRing(bx, banqH + 0.72, bz, 0.068, 0.082, 0.04, 12, amberGlow);
    }
  }

  // Off-asphalt planter pit(s) with sculpted Guadalajara tree/shrubs
  const planterSides = W >= 11.0 ? [-1, 1] : [1];
  for (const sgn of planterSides) {
    const px = sgn * Math.max(portalW * 0.5 + 1.8, Math.min(W * 0.36, W * 0.5 - 1.15));
    if (Math.abs(px) > totBanqW * 0.46) continue;
    const pz = frontZ + banqDepth * 0.56;
    const pitW = Math.min(1.55, banqDepth * 0.62);
    bpStone.get(40).addBox(px, banqH + 0.09, pz, pitW, 0.18, pitW * 0.82, shadeColor(trimCol, 0.88));
    bpConc.get(32).addBox(px, banqH + 0.14, pz, pitW - 0.22, 0.12, pitW * 0.82 - 0.22, soilCol);
    bpLeaf.get(3200).addTreeCluster(
      px, banqH + 0.18, pz,
      1, 0.25, clamp(H * 0.48, 3.2, 4.8),
      trunkCol, leafCol,
      { seed: hashSeed(entry.id) + (sgn > 0 ? 11 : 23), planter: false, canopyLatSegs: 9, canopyLonSegs: 12, trunkSegs: 10 }
    );
    // Low ornamental shrub ring seated inside planter soil
    for (let k = 0; k < 4; k++) {
      const ka = (Math.PI * 2 * k) / 4 + 0.4;
      const kr = pitW * 0.28;
      bpLeaf.get(220).addSphere(px + Math.cos(ka) * kr, banqH + 0.30, pz + Math.sin(ka) * kr * 0.82, 0.22, 0.16, 0.22, 6, 8, shadeColor(leafCol, 0.88 + k * 0.05));
    }
  }

  // Pedestrian streetlamp on one flank when facade is wide enough
  if (W >= 10.5) {
    const lx = -Math.min(W * 0.42, W * 0.5 - 0.9);
    const lz = frontZ + banqDepth - 0.42;
    bpMetal.get(240).addCylinder(lx, banqH, lz, 0.14, 0.09, 0.45, 12, darkTrimCol);
    bpMetal.get(240).addCylinder(lx, banqH + 0.45, lz, 0.065, 0.048, 3.35, 10, darkTrimCol);
    bpMetal.get(180).addCylinder(lx, banqH + 3.80, lz, 0.08, 0.22, 0.18, 12, darkTrimCol);
    bpGlow.get(180).addSphere(lx, banqH + 4.02, lz, 0.18, 0.20, 0.18, 8, 10, amberGlow);
    bpMetal.get(120).addCylinder(lx, banqH + 4.18, lz, 0.22, 0.04, 0.14, 12, darkTrimCol);
  }

  // ------------------------------------------------------------
  // 2. primary_building_mass (split +Z front wall around entrance_main!)
  // ------------------------------------------------------------
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mpStucco = createPrimPool(grpMass, matStucco, "mass_stucco");
  const mpStone = createPrimPool(grpMass, matStone, "mass_stone");
  const mpDark = createPrimPool(grpMass, matWood, "mass_dado");

  const leftBayW = (W - portalW) * 0.5;
  const leftBayCX = -W * 0.5 + leftBayW * 0.5;
  const rightBayCX = W * 0.5 - leftBayW * 0.5;
  const dadoH = isCommercial ? 1.15 : 0.82;

  // Ground-floor foundation plinth seated cleanly at Y = 0.000
  // Left wing & right wing plinth (split around doorway!)
  mpStone.get(40).addBox(leftBayCX, banqH * 0.5, 0, leftBayW, banqH, D, shadeColor(curbDarkCol, 0.90), { uvScale: 0.5 });
  mpStone.get(40).addBox(rightBayCX, banqH * 0.5, 0, leftBayW, banqH, D, shadeColor(curbDarkCol, 0.90), { uvScale: 0.5 });
  // Central plinth behind vestibule (leaving open floor slab for entrance_main)
  const rearCoreD = Math.max(0.8, D - vestD);
  const rearCoreCZ = backZ + rearCoreD * 0.5;
  mpStone.get(40).addBox(0, banqH * 0.5, rearCoreCZ, portalW + 0.02, banqH, rearCoreD, shadeColor(curbDarkCol, 0.90), { uvScale: 0.5 });

  // Ground-floor solid core wings (left & right of vestibule, plus rear behind vestibule)
  mpStucco.get(80).addBox(leftBayCX, banqH + groundH * 0.5, 0, leftBayW, groundH, D, bodyCol, { uvScale: 0.35 });
  mpStucco.get(80).addBox(rightBayCX, banqH + groundH * 0.5, 0, leftBayW, groundH, D, bodyCol, { uvScale: 0.35 });
  mpStucco.get(80).addBox(0, banqH + groundH * 0.5, rearCoreCZ, portalW + 0.02, groundH, rearCoreD, bodyCol, { uvScale: 0.35 });

  // Ground-floor upper spandrel/lintel above entrance_main cutout
  const spandrelH = Math.max(0.28, groundH - portalH);
  mpStucco.get(40).addBox(0, banqH + portalH + spandrelH * 0.5, frontZ - vestD * 0.5, portalW + 0.02, spandrelH, vestD, bodyCol, { uvScale: 0.35 });

  // Ground-floor zócalo/dado stone trim wrapping outer walls (split around +Z doorway)
  const dadoCol = isCommercial ? darkTrimCol : shadeColor(trimCol, 0.88);
  mpDark.get(40).addBox(leftBayCX, banqH + dadoH * 0.5, frontZ + 0.03, leftBayW + 0.02, dadoH, 0.06, dadoCol);
  mpDark.get(40).addBox(rightBayCX, banqH + dadoH * 0.5, frontZ + 0.03, leftBayW + 0.02, dadoH, 0.06, dadoCol);
  mpDark.get(40).addBox(0, banqH + dadoH * 0.5, backZ - 0.03, W + 0.06, dadoH, 0.06, dadoCol);
  mpDark.get(40).addBox(-W * 0.5 - 0.03, banqH + dadoH * 0.5, 0, 0.06, dadoH, D + 0.06, dadoCol);
  mpDark.get(40).addBox(W * 0.5 + 0.03, banqH + dadoH * 0.5, 0, 0.06, dadoH, D + 0.06, dadoCol);

  // Upper floors (subtle architectural setback on top story for Guadalajara silhouette)
  for (let fl = 1; fl < floors; fl++) {
    const fy0 = banqH + groundH + (fl - 1) * upperFloorH;
    const inset = fl === floors - 1 && floors >= 3 ? 0.45 : 0.0;
    const fw = W - inset * 2;
    const fd = D - inset * 2;
    const flCol = fl % 2 === 1 ? shadeColor(bodyCol, 1.03) : shadeColor(bodyCol, 0.97);
    mpStucco.get(80).addBox(0, fy0 + upperFloorH * 0.5, 0, fw, upperFloorH, fd, flCol, { uvScale: 0.35 });
    // Horizontal stringcourse belt separating stories
    mpStone.get(40).addBox(0, fy0, 0, fw + 0.24, 0.22, fd + 0.24, shadeColor(trimCol, 1.02), { uvScale: 0.5 });
  }

  // Corner pilasters / quoins on all 4 corners
  const pilW = 0.46;
  const totalWallH = roofY - banqH;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mpStone.get(40).addBox(sx * (W * 0.5 - pilW * 0.35), banqH + totalWallH * 0.5, sz * (D * 0.5 - pilW * 0.35), pilW, totalWallH, pilW, shadeColor(trimCol, 0.98), { uvScale: 0.5 });
    }
  }

  // Subtle decorative vertical accent fins on commercial facades
  if (isCommercial) {
    for (const sgn of [-1, 1]) {
      const fx = sgn * (portalW * 0.5 + 0.55);
      if (Math.abs(fx) < W * 0.46) {
        mpStone.get(40).addBox(fx, banqH + totalWallH * 0.5, frontZ + 0.08, 0.26, totalWallH, 0.16, accentCol);
      }
    }
  }

  // ------------------------------------------------------------
  // 3. street_facade_windows
  // ------------------------------------------------------------
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wpPools = {
    stone: createPrimPool(grpWin, matStone, "win_stone"),
    glass: createPrimPool(grpWin, matGlass, "win_glass"),
    metal: createPrimPool(grpWin, matMetal, "win_metal"),
    glow: createPrimPool(grpWin, matGlow, "win_glow"),
  };

  // Ground-floor cornice band (split around doorway!)
  const cornY = banqH + groundH;
  wpPools.stone.get(32).addBox(leftBayCX, cornY, frontZ + 0.10, leftBayW + 0.04, 0.20, 0.22, trimCol);
  wpPools.stone.get(32).addBox(rightBayCX, cornY, frontZ + 0.10, leftBayW + 0.04, 0.20, 0.22, trimCol);

  // Place street-front (+Z) ground-floor windows in left & right bays
  const gfWinH = isCommercial ? clamp(groundH * 0.56, 1.8, 2.3) : 1.55;
  const gfWinW = isCommercial ? clamp(leftBayW * 0.56, 1.4, 2.8) : clamp(leftBayW * 0.48, 1.2, 1.9);
  const gfWinY = banqH + (isCommercial ? groundH * 0.48 : groundH * 0.54);
  if (leftBayW >= 2.2) {
    const nPerBay = Math.max(1, Math.min(3, Math.floor((leftBayW - 0.8) / 2.8)));
    for (let i = 0; i < nPerBay; i++) {
      const t = (i + 0.5) / nPerBay;
      const wxL = -W * 0.5 + 0.35 + (leftBayW - 0.7) * t;
      const wxR = portalW * 0.5 + 0.35 + (leftBayW - 0.7) * t;
      addWindowAssembly(wpPools, wxL, gfWinY, frontZ, Math.min(gfWinW, (leftBayW - 0.9) / nPerBay - 0.3), gfWinH, "+Z", {
        trimColor: trimCol, glassColor: glassCol, metalColor: darkTrimCol, glowColor: amberGlow, hasBalcony: false, isGlow: i % 2 === 0,
      });
      addWindowAssembly(wpPools, wxR, gfWinY, frontZ, Math.min(gfWinW, (leftBayW - 0.9) / nPerBay - 0.3), gfWinH, "+Z", {
        trimColor: trimCol, glassColor: glassCol, metalColor: darkTrimCol, glowColor: amberGlow, hasBalcony: false, isGlow: i % 2 === 1,
      });
    }
  }

  // Upper-floor street-front (+Z) windows with wrought-iron balconies (herreria)
  const nUpperCols = Math.max(2, Math.min(6, Math.floor((W - 1.4) / 3.1)));
  for (let fl = 1; fl < floors; fl++) {
    const inset = fl === floors - 1 && floors >= 3 ? 0.45 : 0.0;
    const fw = W - inset * 2;
    const fz = frontZ - inset;
    const fy = banqH + groundH + (fl - 1) * upperFloorH + upperFloorH * 0.54;
    const winH = clamp(upperFloorH * 0.56, 1.55, 2.1);
    const winW = clamp((fw - 1.8) / nUpperCols * 0.52, 1.25, 1.95);
    for (let c = 0; c < nUpperCols; c++) {
      const wx = -fw * 0.5 + 0.9 + ((fw - 1.8) * (c + 0.5)) / nUpperCols;
      addWindowAssembly(wpPools, wx, fy, fz, winW, winH, "+Z", {
        trimColor: trimCol, glassColor: glassCol, metalColor: darkTrimCol, glowColor: amberGlow,
        hasBalcony: true, isGlow: (fl + c) % 2 === 0,
      });
    }
  }

  // Side (±X) and rear (-Z) fenestration for complete 360° architecture
  const nSideCols = Math.max(2, Math.min(5, Math.floor((D - 2.0) / 3.8)));
  for (let fl = 0; fl < floors; fl++) {
    const inset = fl === floors - 1 && floors >= 3 ? 0.45 : 0.0;
    const fw = W - inset * 2;
    const fd = D - inset * 2;
    const fy = fl === 0 ? banqH + groundH * 0.55 : banqH + groundH + (fl - 1) * upperFloorH + upperFloorH * 0.55;
    const winH = 1.45;
    const winW = 1.35;
    for (let c = 0; c < nSideCols; c++) {
      const wz = -fd * 0.5 + 1.0 + ((fd - 2.0) * (c + 0.5)) / nSideCols;
      addWindowAssembly(wpPools, fw * 0.5, fy, wz, winW, winH, "+X", {
        trimColor: trimCol, glassColor: glassCol, metalColor: darkTrimCol, glowColor: amberGlow,
        hasBalcony: false, isGlow: (fl + c) % 3 === 0,
      });
      addWindowAssembly(wpPools, -fw * 0.5, fy, wz, winW, winH, "-X", {
        trimColor: trimCol, glassColor: glassCol, metalColor: darkTrimCol, glowColor: amberGlow,
        hasBalcony: false, isGlow: (fl + c) % 3 === 1,
      });
    }
    const nRearCols = Math.max(2, Math.min(5, Math.floor((fw - 1.6) / 3.6)));
    for (let c = 0; c < nRearCols; c++) {
      const wx = -fw * 0.5 + 0.8 + ((fw - 1.6) * (c + 0.5)) / nRearCols;
      addWindowAssembly(wpPools, wx, fy, -fd * 0.5, winW, winH, "-Z", {
        trimColor: trimCol, glassColor: glassCol, metalColor: darkTrimCol, glowColor: amberGlow,
        hasBalcony: false, isGlow: (fl + c) % 4 === 0,
      });
    }
  }

  // ------------------------------------------------------------
  // 4. entrance_main (open walkable hollow vestibule facing +Z!)
  // ------------------------------------------------------------
  const grpEnt = scene.createMeshGroup("entrance_main");
  const epStone = createPrimPool(grpEnt, matStone, "ent_stone");
  const epWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const epMetal = createPrimPool(grpEnt, matMetal, "ent_metal");
  const epGlow = createPrimPool(grpEnt, matGlow, "ent_glow");

  // Vestibule floor slab (walkable threshold seated at Y = 0.000 -> banqH)
  epStone.get(40).addBox(0, banqH * 0.5, frontZ - vestD * 0.5, portalW + 0.08, banqH, vestD + 0.08, shadeColor(trimCol, 0.90));
  // Vestibule ceiling soffit
  epStone.get(40).addBox(0, banqH + portalH - 0.06, frontZ - vestD * 0.5, portalW + 0.08, 0.14, vestD + 0.08, shadeColor(trimCol, 0.96));
  // Vestibule interior left & right lining walls
  epStone.get(40).addBox(-portalW * 0.5 + 0.08, banqH + portalH * 0.5, frontZ - vestD * 0.5, 0.16, portalH, vestD, shadeColor(bodyCol, 0.92));
  epStone.get(40).addBox(portalW * 0.5 - 0.08, banqH + portalH * 0.5, frontZ - vestD * 0.5, 0.16, portalH, vestD, shadeColor(bodyCol, 0.92));
  // Interior back wall + recessed double wood/bronze doors
  const backDoorZ = frontZ - vestD;
  epWood.get(40).addBox(0, banqH + portalH * 0.5, backDoorZ + 0.08, portalW - 0.12, portalH - 0.12, 0.14, woodBronzeCol);
  // Door leaf paneling & brass handles
  for (const sgn of [-1, 1]) {
    const dx = sgn * (portalW * 0.24);
    epWood.get(40).addBox(dx, banqH + portalH * 0.44, backDoorZ + 0.17, portalW * 0.38, portalH * 0.68, 0.05, shadeColor(woodBronzeCol, 1.18));
    epMetal.get(40).addBox(sgn * 0.12, banqH + 1.05, backDoorZ + 0.21, 0.06, 0.34, 0.05, accentCol);
  }

  // Sculpted exterior stone jambs, fluted flanking columns & architrave lintel
  epStone.get(40).addBox(-portalW * 0.5 - 0.16, banqH + portalH * 0.5, frontZ + 0.12, 0.32, portalH + 0.18, 0.30, trimCol);
  epStone.get(40).addBox(portalW * 0.5 + 0.16, banqH + portalH * 0.5, frontZ + 0.12, 0.32, portalH + 0.18, 0.30, trimCol);
  for (const sgn of [-1, 1]) {
    const colX = sgn * (portalW * 0.5 + 0.22);
    epStone.get(420).addCylinder(colX, banqH, frontZ + 0.32, 0.14, 0.125, portalH - 0.10, 12, shadeColor(trimCol, 1.02), { flutes: 8, rings: 2 });
    epStone.get(60).addCylinder(colX, banqH + portalH - 0.10, frontZ + 0.32, 0.125, 0.17, 0.18, 12, trimCol);
  }
  epStone.get(40).addBox(0, banqH + portalH + 0.16, frontZ + 0.14, portalW + 0.72, 0.34, 0.34, shadeColor(trimCol, 1.04));

  // Cantilevered canopy / marquee projecting over sidewalk
  const canD = Math.min(1.35, banqDepth * 0.58);
  const canW = portalW + 0.96;
  const canY = banqH + portalH + 0.24;
  epMetal.get(40).addBox(0, canY, frontZ + canD * 0.5, canW, 0.14, canD, darkTrimCol);
  epMetal.get(40).addBox(0, canY + 0.08, frontZ + canD - 0.04, canW + 0.06, 0.06, 0.08, accentCol);
  // Diagonal canopy tension rods
  for (const sgn of [-1, 1]) {
    const rx = sgn * (canW * 0.42);
    epMetal.get(120).addTube(
      [[rx, canY + 0.04, frontZ + canD * 0.82], [rx, canY + 0.52, frontZ + 0.06]],
      0.028, 6, darkTrimCol
    );
  }

  // Warm-amber entry sconces flanking portal + vestibule ceiling downlight
  for (const sgn of [-1, 1]) {
    const sx = sgn * (portalW * 0.5 + 0.42);
    const sy = banqH + 2.25;
    epMetal.get(60).addBox(sx, sy, frontZ + 0.14, 0.14, 0.34, 0.16, darkTrimCol);
    epGlow.get(60).addBox(sx, sy, frontZ + 0.20, 0.09, 0.22, 0.09, amberGlow);
  }
  epGlow.get(40).addBox(0, banqH + portalH - 0.14, frontZ - vestD * 0.5, 0.48, 0.06, 0.48, amberGlow);

  // ------------------------------------------------------------
  // 5. azotea_roof_parapet
  // ------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rpRoof = createPrimPool(grpRoof, matRoof, "roof_slab");
  const rpStone = createPrimPool(grpRoof, matStone, "roof_parapet");
  const rpMetal = createPrimPool(grpRoof, matMetal, "roof_metal");
  const rpWood = createPrimPool(grpRoof, matWood, "roof_wood");

  const topInset = floors >= 3 ? 0.45 : 0.0;
  const rW = W - topInset * 2;
  const rD = D - topInset * 2;
  const pThick = 0.34;

  // Waterproof azotea slab
  rpRoof.get(40).addBox(0, roofY + 0.08, 0, rW - 0.08, 0.16, rD - 0.08, roofTerracotta, { uvScale: 0.4 });
  // Perimeter parapet walls + beveled coping cap
  rpStone.get(40).addBox(0, roofY + parapetH * 0.5, rD * 0.5 - pThick * 0.5, rW, parapetH, pThick, trimCol);
  rpStone.get(40).addBox(0, roofY + parapetH * 0.5, -rD * 0.5 + pThick * 0.5, rW, parapetH, pThick, trimCol);
  rpStone.get(40).addBox(-rW * 0.5 + pThick * 0.5, roofY + parapetH * 0.5, 0, pThick, parapetH, rD - pThick * 2, trimCol);
  rpStone.get(40).addBox(rW * 0.5 - pThick * 0.5, roofY + parapetH * 0.5, 0, pThick, parapetH, rD - pThick * 2, trimCol);

  const copY = roofY + parapetH + 0.04;
  rpStone.get(40).addBox(0, copY, rD * 0.5 - pThick * 0.5, rW + 0.12, 0.08, pThick + 0.12, shadeColor(trimCol, 1.06));
  rpStone.get(40).addBox(0, copY, -rD * 0.5 + pThick * 0.5, rW + 0.12, 0.08, pThick + 0.12, shadeColor(trimCol, 1.06));
  rpStone.get(40).addBox(-rW * 0.5 + pThick * 0.5, copY, 0, pThick + 0.12, 0.08, rD + 0.12, shadeColor(trimCol, 1.06));
  rpStone.get(40).addBox(rW * 0.5 - pThick * 0.5, copY, 0, pThick + 0.12, 0.08, rD + 0.12, shadeColor(trimCol, 1.06));

  // Front parapet dentil molding blocks
  const nDentils = Math.max(8, Math.floor(rW / 0.52));
  for (let i = 0; i < nDentils; i++) {
    const dx = -rW * 0.48 + (rW * 0.96 * i) / (nDentils - 1);
    rpStone.get(28).addBox(dx, copY - 0.14, rD * 0.5 + 0.08, 0.18, 0.14, 0.14, shadeColor(trimCol, 0.95));
  }

  // Stair bulkhead (cubo de escalera) toward rear corner
  const stairW = clamp(rW * 0.24, 2.2, 3.6);
  const stairD = clamp(rD * 0.24, 2.2, 3.4);
  const stairH = 2.05;
  const sx = -rW * 0.26;
  const sz = -rD * 0.22;
  rpStone.get(40).addBox(sx, roofY + 0.16 + stairH * 0.5, sz, stairW, stairH, stairD, shadeColor(bodyCol, 0.96));
  rpStone.get(40).addBox(sx, roofY + 0.16 + stairH + 0.08, sz, stairW + 0.24, 0.16, stairD + 0.24, trimCol);
  rpWood.get(40).addBox(sx, roofY + 0.16 + 1.0, sz + stairD * 0.5 + 0.03, 0.92, 1.92, 0.06, woodBronzeCol);

  // Lathed tinaco water tank on elevated welded stand
  const tx = rW * 0.26;
  const tz = -rD * 0.24;
  const standH = 1.05;
  for (const ox of [-0.45, 0.45]) {
    for (const oz of [-0.45, 0.45]) {
      rpMetal.get(80).addCylinder(tx + ox, roofY + 0.16, tz + oz, 0.04, 0.04, standH, 10, darkTrimCol);
    }
  }
  rpMetal.get(40).addBox(tx, roofY + 0.16 + standH, tz, 1.08, 0.08, 1.08, darkTrimCol);
  const tinacoProf = [
    [0.0, 0.0], [0.56, 0.0], [0.58, 0.12], [0.58, 0.92],
    [0.52, 1.08], [0.24, 1.18], [0.24, 1.28], [0.0, 1.28],
  ];
  rpMetal.get(480).addLathe(tx, roofY + 0.20 + standH, tz, tinacoProf, 24, tinacoCol);

  // Solar water heater array (warm-bronze/obsidian frame — zero cool-blue!)
  const solX = rW * 0.18;
  const solZ = rD * 0.16;
  rpMetal.get(40).addBox(solX, roofY + 0.56, solZ - 0.52, 1.95, 0.72, 0.12, darkTrimCol);
  rpMetal.get(200).addCylinder(solX - 0.95, roofY + 0.92, solZ - 0.52, 0.24, 0.24, 1.90, 16, shadeColor(trimCol, 0.92));
  for (let i = 0; i < 12; i++) {
    const px = solX - 0.84 + i * 0.15;
    rpMetal.get(100).addTube(
      [[px, roofY + 0.88, solZ - 0.42], [px, roofY + 0.26, solZ + 0.58]],
      0.042, 8, solarFrameCol
    );
  }

  // Screened HVAC condenser unit
  const hx = -rW * 0.24;
  const hz = rD * 0.18;
  rpMetal.get(40).addBox(hx, roofY + 0.52, hz, 1.35, 0.76, 0.95, shadeColor(curbDarkCol, 0.92));
  rpMetal.get(120).addRing(hx, roofY + 0.90, hz, 0.22, 0.34, 0.06, 14, darkTrimCol);
  for (let l = 0; l < 4; l++) {
    rpMetal.get(40).addBox(hx, roofY + 0.32 + l * 0.14, hz + 0.49, 1.15, 0.04, 0.05, darkTrimCol);
  }

  // Optional pergola slats for large commercial/residential footprints
  if (rW * rD >= 220) {
    const pgX = 0;
    const pgZ = rD * 0.02;
    const pgW = Math.min(5.2, rW * 0.28);
    const pgD = Math.min(4.2, rD * 0.22);
    for (const ox of [-pgW * 0.46, pgW * 0.46]) {
      for (const oz of [-pgD * 0.46, pgD * 0.46]) {
        rpWood.get(40).addBox(pgX + ox, roofY + 1.25, pgZ + oz, 0.14, 2.2, 0.14, woodBronzeCol);
      }
    }
    for (let s = 0; s <= 6; s++) {
      const sz2 = pgZ - pgD * 0.46 + (pgD * 0.92 * s) / 6;
      rpWood.get(40).addBox(pgX, roofY + 2.38, sz2, pgW + 0.2, 0.09, 0.10, shadeColor(woodBronzeCol, 1.12));
    }
  }

  // ------------------------------------------------------------
  // Scene Hierarchy (<ID>_Root with exact requiredParts children)
  // ------------------------------------------------------------
  const rootName = `${entry.id}_Root`;
  const childIdx = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanq.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];

  scene.addNode({
    name: rootName,
    children: childIdx,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const glbOutPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbOutPath);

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
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[BUILT] ${entry.id}: tris=${stats.triangles} verts=${stats.vertices} kb=${stats.kb} bboxMin=[${stats.bboxMin.join(",")}]`);
}

main();
