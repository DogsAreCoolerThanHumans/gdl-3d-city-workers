#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C123
 * Colonia Americana Corredor Av Vallarta y Union (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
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
const SHARD_ID = "C123";
const BUILDER_NAME = "build_C123.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Vallarta";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = raw.shards ?? raw.items ?? (Array.isArray(raw) ? raw : []);
  const entry = list.find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

/**
 * Add a rounded-corner horizontal slab (banqueta / curb platform) extruded from y0 to y1.
 */
function addRoundedSlab(pool, cx, cz, halfW, halfD, radius, y0, y1, cornerSegs, topCol, sideCol, opts = {}) {
  const r = Math.min(radius, halfW * 0.45, halfD * 0.45);
  const pts = [];
  const corners = [
    [cx + halfW - r, cz + halfD - r, 0, Math.PI * 0.5],
    [cx - halfW + r, cz + halfD - r, Math.PI * 0.5, Math.PI],
    [cx - halfW + r, cz - halfD + r, Math.PI, Math.PI * 1.5],
    [cx + halfW - r, cz - halfD + r, Math.PI * 1.5, TAU],
  ];
  for (const [ox, oz, a0, a1] of corners) {
    for (let i = 0; i <= cornerSegs; i++) {
      const a = a0 + ((a1 - a0) * i) / cornerSegs;
      pts.push([ox + Math.cos(a) * r, oz + Math.sin(a) * r]);
    }
  }

  const n = pts.length;
  const bevel = opts.bevel ?? 0.035;
  const groundY = opts.groundY ?? 0.0;
  const uvScale = opts.uvScale ?? 0.35;

  // Perimeter wall with top bevel
  const mbSide = pool.get(n * 8 + 16);
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dz / len;
    const nz = -dx / len;
    const ix0 = x0 - nx * bevel;
    const iz0 = z0 - nz * bevel;
    const ix1 = x1 - nx * bevel;
    const iz1 = z1 - nz * bevel;

    // Lower vertical curb face
    mbSide.addFlatQuad(
      [x0, y0, z0],
      [x1, y0, z1],
      [x1, y1 - bevel, z1],
      [x0, y1 - bevel, z0],
      shadeColor(sideCol, 0.94),
      { groundY, uvScale }
    );
    // Beveled lip face
    mbSide.addFlatQuad(
      [x0, y1 - bevel, z0],
      [x1, y1 - bevel, z1],
      [ix1, y1, iz1],
      [ix0, y1, iz0],
      shadeColor(sideCol, 1.04),
      { groundY, uvScale }
    );
  }

  // Top face fan around center
  const mbTop = pool.get(n + 8);
  const cIdx = mbTop.addVertex(cx, y1, cz, 0, 1, 0, cx * uvScale, cz * uvScale, shadeColor(topCol, 1.0));
  const ring = [];
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % n];
    const [xp, zp] = pts[(i - 1 + n) % n];
    const dx = x1 - xp;
    const dz = z1 - zp;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dz / len;
    const nz = -dx / len;
    const px = x0 - nx * bevel;
    const pz = z0 - nz * bevel;
    ring.push(mbTop.addVertex(px, y1, pz, 0, 1, 0, px * uvScale, pz * uvScale, shadeColor(topCol, 0.97)));
  }
  for (let i = 0; i < n; i++) {
    mbTop.addTriangle(cIdx, ring[(i + 1) % n], ring[i]);
  }
}

/**
 * Add a recessed window frame with sill, lintel, mullions, and warm tinted glass pane.
 * Normal faces along `dir` (+Z, -Z, +X, -X).
 */
function addRecessedWindow(framePool, glassPool, cx, cy, cz, w, h, dir, frameCol, sillCol, glassCol, opts = {}) {
  const depth = opts.depth ?? 0.22;
  const trimT = opts.trimT ?? 0.11;
  const isZ = dir === "+Z" || dir === "-Z";
  const sign = dir === "+Z" || dir === "+X" ? 1 : -1;

  const placeBox = (pool, u, v, d, su, sv, sd, col) => {
    if (isZ) {
      pool.get(24).addBox(cx + u, cy + v, cz + d * sign, su, sv, sd, col, { groundY: 0.16 });
    } else {
      pool.get(24).addBox(cx + d * sign, cy + v, cz + u, sd, sv, su, col, { groundY: 0.16 });
    }
  };

  // Outer stone surround (left, right, top lintel, bottom sill)
  placeBox(framePool, -(w * 0.5 + trimT * 0.5), 0, 0.04, trimT, h + trimT * 0.5, depth, frameCol);
  placeBox(framePool, +(w * 0.5 + trimT * 0.5), 0, 0.04, trimT, h + trimT * 0.5, depth, frameCol);
  placeBox(framePool, 0, h * 0.5 + trimT * 0.55, 0.07, w + trimT * 2.5, trimT * 1.15, depth + 0.08, sillCol);
  placeBox(framePool, 0, -(h * 0.5 + 0.065), 0.10, w + trimT * 2.8, 0.13, depth + 0.16, sillCol);

  // Recessed glass plane
  placeBox(glassPool, 0, 0, -0.04, w, h, 0.04, glassCol);

  // Thin bronze mullions (vertical center + horizontal transom)
  const mCol = opts.mullionCol ?? hexToLinear("#3B3734");
  placeBox(framePool, 0, 0, -0.015, 0.045, h, 0.045, mCol);
  placeBox(framePool, 0, h * 0.14, -0.015, w, 0.045, 0.045, mCol);
}

/**
 * Add a wrought-iron balcony projecting from a facade wall along `dir` (+Z, -Z).
 */
function addBalconyZ(ironPool, stonePool, cx, floorY, wallZ, width, proj, sign, stoneCol, ironCol) {
  const slabT = 0.16;
  const railH = 0.96;
  const centerZ = wallZ + sign * (proj * 0.5);

  // Molded stone slab + 2 corbel brackets
  stonePool.get(24).addBox(cx, floorY - slabT * 0.5, centerZ, width, slabT, proj, stoneCol, { groundY: 0.16 });
  for (const bx of [-width * 0.36, width * 0.36]) {
    stonePool.get(24).addBox(cx + bx, floorY - slabT - 0.18, wallZ + sign * (proj * 0.32), 0.16, 0.36, proj * 0.64, shadeColor(stoneCol, 0.9), { groundY: 0.16 });
  }

  // Top & bottom iron rails
  const frontZ = wallZ + sign * (proj - 0.05);
  ironPool.get(24).addBox(cx, floorY + railH, frontZ, width - 0.06, 0.05, 0.05, ironCol, { groundY: 0.16 });
  ironPool.get(24).addBox(cx, floorY + 0.09, frontZ, width - 0.06, 0.04, 0.04, ironCol, { groundY: 0.16 });
  for (const sx of [-1, 1]) {
    const sideX = cx + sx * (width * 0.5 - 0.04);
    ironPool.get(24).addBox(sideX, floorY + railH, centerZ, 0.05, 0.05, proj - 0.06, ironCol, { groundY: 0.16 });
    ironPool.get(24).addBox(sideX, floorY + 0.09, centerZ, 0.04, 0.04, proj - 0.06, ironCol, { groundY: 0.16 });
  }

  // Vertical balusters
  const nFront = Math.max(5, Math.round(width / 0.18));
  const mb = ironPool.get((nFront + 8) * 24);
  for (let i = 0; i <= nFront; i++) {
    const bx = cx - (width * 0.5 - 0.06) + ((width - 0.12) * i) / nFront;
    mb.addCylinder(bx, floorY + 0.08, frontZ, 0.016, 0.016, railH - 0.08, 6, ironCol, { groundY: 0.16 });
  }
  const nSide = Math.max(2, Math.round(proj / 0.22));
  for (const sx of [-1, 1]) {
    const sideX = cx + sx * (width * 0.5 - 0.04);
    for (let i = 1; i < nSide; i++) {
      const bz = wallZ + sign * ((proj - 0.08) * i) / nSide;
      mb.addCylinder(sideX, floorY + 0.08, bz, 0.016, 0.016, railH - 0.08, 6, ironCol, { groundY: 0.16 });
    }
  }
}

/**
 * Add an ornate streetlamp standard anchored cleanly at sidewalk height y0.
 */
function addStreetlamp(ironPool, lampPool, x, y0, z, height, ironCol, globeCol) {
  const mbI = ironPool.get(1600);
  // Base plinth + tapered fluted shaft + collar
  mbI.addCylinder(x, y0, z, 0.24, 0.21, 0.28, 10, shadeColor(ironCol, 0.9), { groundY: y0 });
  mbI.addCylinder(x, y0 + 0.28, z, 0.18, 0.12, 0.90, 10, ironCol, { groundY: y0 });
  mbI.addCylinder(x, y0 + 1.18, z, 0.11, 0.065, height - 1.55, 8, ironCol, { flutes: 6, groundY: y0 });
  mbI.addRing(x, y0 + 1.15, z, 0.09, 0.15, 0.08, 10, shadeColor(ironCol, 1.15), { groundY: y0 });

  // Double-scroll cross-arms
  const armY = y0 + height - 0.55;
  for (const sx of [-1, 1]) {
    mbI.addTube(
      [
        [x, armY - 0.22, z],
        [x + sx * 0.34, armY + 0.06, z],
        [x + sx * 0.58, armY + 0.26, z],
      ],
      0.028,
      6,
      ironCol,
      { groundY: y0 }
    );
    // Lantern cap & base cup
    mbI.addCylinder(x + sx * 0.58, armY + 0.26, z, 0.08, 0.13, 0.08, 6, ironCol, { groundY: y0 });
    mbI.addCylinder(x + sx * 0.58, armY + 0.62, z, 0.17, 0.04, 0.14, 6, ironCol, { groundY: y0 });
    // Warm amber OLED lantern globe
    lampPool.get(160).addCylinder(x + sx * 0.58, armY + 0.34, z, 0.11, 0.14, 0.28, 6, globeCol, { groundY: y0 });
  }
}

/**
 * Add a warm parota wood + cast bronze sidewalk bench anchored at y0.
 */
function addBench(woodPool, ironPool, cx, y0, cz, rotY, woodCol, ironCol) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const mbW = woodPool.get(220);
  const mbI = ironPool.get(220);
  // 4 seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.18 + i * 0.12;
    const [wx, wy, wz] = xf(0, 0.44, lz);
    mbW.addBox(wx, wy, wz, 1.85, 0.045, 0.095, shadeColor(woodCol, 0.96 + (i % 2) * 0.06), { yaw: rotY, groundY: y0 });
  }
  // 2 backrest slats
  for (let i = 0; i < 2; i++) {
    const [wx, wy, wz] = xf(0, 0.66 + i * 0.16, -0.25 - i * 0.03);
    mbW.addBox(wx, wy, wz, 1.85, 0.10, 0.045, woodCol, { yaw: rotY, groundY: y0 });
  }
  // 3 cast bronze legs
  for (const lx of [-0.74, 0, 0.74]) {
    const [ix, iy, iz] = xf(lx, 0.22, 0);
    mbI.addBox(ix, iy, iz, 0.065, 0.44, 0.46, ironCol, { yaw: rotY, groundY: y0 });
    const [bx, by, bz] = xf(lx, 0.64, -0.24);
    mbI.addBox(bx, by, bz, 0.06, 0.46, 0.055, ironCol, { yaw: rotY, groundY: y0 });
  }
}

/**
 * Add rooftop mechanical / authentic azotea details: skylight, solar heater, tinaco, HVAC enclosure.
 */
function addAzoteaEquipment(stonePool, metalPool, terraPool, glassPool, cx, roofY, cz, bw, bd, seed, cols) {
  // Stepped perimeter parapet with coping cap
  const pH = 0.88;
  const pT = 0.36;
  const mbP = stonePool.get(320);
  mbP.addBox(cx, roofY + pH * 0.5, cz + bd * 0.5 - pT * 0.5, bw, pH, pT, cols.parapet, { groundY: roofY });
  mbP.addBox(cx, roofY + pH * 0.5, cz - bd * 0.5 + pT * 0.5, bw, pH, pT, cols.parapet, { groundY: roofY });
  mbP.addBox(cx - bw * 0.5 + pT * 0.5, roofY + pH * 0.5, cz, pT, pH, bd - pT * 2, cols.parapet, { groundY: roofY });
  mbP.addBox(cx + bw * 0.5 - pT * 0.5, roofY + pH * 0.5, cz, pT, pH, bd - pT * 2, cols.parapet, { groundY: roofY });
  // Coping caps
  const capH = 0.12;
  mbP.addBox(cx, roofY + pH + capH * 0.5, cz + bd * 0.5 - pT * 0.5, bw + 0.12, capH, pT + 0.14, cols.coping, { groundY: roofY });
  mbP.addBox(cx, roofY + pH + capH * 0.5, cz - bd * 0.5 + pT * 0.5, bw + 0.12, capH, pT + 0.14, cols.coping, { groundY: roofY });
  mbP.addBox(cx - bw * 0.5 + pT * 0.5, roofY + pH + capH * 0.5, cz, pT + 0.14, capH, bd, cols.coping, { groundY: roofY });
  mbP.addBox(cx + bw * 0.5 - pT * 0.5, roofY + pH + capH * 0.5, cz, pT + 0.14, capH, bd, cols.coping, { groundY: roofY });

  // Staircase penthouse bulkhead (cubo de escalera)
  const phW = 2.6;
  const phD = 3.0;
  const phX = cx + ((seed % 2 === 0 ? -1 : 1) * (bw * 0.22));
  const phZ = cz - bd * 0.16;
  if (roofY + 2.4 < 17.6) {
    stonePool.get(80).addBox(phX, roofY + 1.15, phZ, phW, 2.3, phD, cols.parapet, { groundY: roofY });
    stonePool.get(40).addBox(phX, roofY + 2.36, phZ, phW + 0.24, 0.14, phD + 0.24, cols.coping, { groundY: roofY });
    metalPool.get(40).addBox(phX, roofY + 1.0, phZ + phD * 0.5 + 0.02, 0.9, 1.9, 0.06, cols.iron, { groundY: roofY });
  }

  // Skylight (tragaluz) with warm amber glazing and bronze ribs
  if (bw >= 7.0 && roofY + 0.85 < 17.7) {
    const skX = cx + ((seed % 2 === 0 ? 1 : -1) * (bw * 0.18));
    const skZ = cz + bd * 0.12;
    stonePool.get(40).addBox(skX, roofY + 0.22, skZ, 2.8, 0.44, 3.6, cols.coping, { groundY: roofY });
    glassPool.get(60).addGabledRoof(skX, roofY + 0.44, skZ, 2.9, 0.58, 3.7, cols.glass, { groundY: roofY });
    const mbM = metalPool.get(100);
    for (let i = -1; i <= 1; i++) {
      mbM.addBox(skX, roofY + 0.74, skZ + i * 1.15, 2.95, 0.06, 0.06, cols.iron, { groundY: roofY });
    }
    mbM.addBox(skX, roofY + 1.02, skZ, 0.08, 0.08, 3.74, cols.iron, { groundY: roofY });
  }

  // Solar water heater array
  const shX = cx + ((seed % 3 === 0 ? -1 : 1) * (bw * 0.26));
  const shZ = cz + bd * 0.22;
  const mbM = metalPool.get(220);
  mbM.addCylinder(shX - 0.8, roofY + 0.65, shZ, 0.24, 0.24, 0.08, 10, cols.steel, { groundY: roofY });
  mbM.addBox(shX, roofY + 0.78, shZ, 1.85, 0.42, 0.42, cols.steel, { groundY: roofY });
  for (let i = 0; i < 6; i++) {
    const tx = shX - 0.72 + i * 0.288;
    mbM.addBox(tx, roofY + 0.42, shZ + 0.55, 0.16, 0.06, 1.15, cols.collector, { groundY: roofY });
    mbM.addBox(tx, roofY + 0.35, shZ - 0.1, 0.05, 0.70, 0.05, cols.iron, { groundY: roofY });
  }

  // Mexican rooftop tinaco (ribbed cylindrical tank on concrete pier)
  const tnX = cx + ((seed % 2 === 0 ? -1 : 1) * (bw * 0.32));
  const tnZ = cz - bd * 0.30;
  stonePool.get(40).addBox(tnX, roofY + 0.35, tnZ, 1.25, 0.70, 1.25, cols.coping, { groundY: roofY });
  const mbT = terraPool.get(220);
  mbT.addCylinder(tnX, roofY + 0.70, tnZ, 0.52, 0.52, 1.05, 14, cols.tinaco, { groundY: roofY });
  mbT.addRing(tnX, roofY + 0.96, tnZ, 0.50, 0.56, 0.07, 14, shadeColor(cols.tinaco, 0.86), { groundY: roofY });
  mbT.addRing(tnX, roofY + 1.26, tnZ, 0.50, 0.56, 0.07, 14, shadeColor(cols.tinaco, 0.86), { groundY: roofY });
  mbT.addCylinder(tnX, roofY + 1.75, tnZ, 0.52, 0.26, 0.18, 14, shadeColor(cols.tinaco, 1.08), { groundY: roofY });

  // Screened HVAC enclosure with louvered walls & circular fan shroud
  const hvX = cx + ((seed % 2 === 0 ? 1 : -1) * (bw * 0.28));
  const hvZ = cz - bd * 0.28;
  metalPool.get(160).addBox(hvX, roofY + 0.50, hvZ, 1.9, 1.0, 1.4, cols.hvac, { groundY: roofY });
  metalPool.get(80).addRing(hvX - 0.38, roofY + 1.0, hvZ, 0.26, 0.38, 0.09, 12, cols.iron, { groundY: roofY });
  metalPool.get(80).addRing(hvX + 0.38, roofY + 1.0, hvZ, 0.26, 0.38, 0.09, 12, cols.iron, { groundY: roofY });
  // Louver ribs
  for (let lv = 0; lv < 4; lv++) {
    metalPool.get(40).addBox(hvX, roofY + 0.18 + lv * 0.22, hvZ + 0.72, 1.86, 0.05, 0.05, cols.iron, { groundY: roofY });
  }
}

function buildC123() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C123_Colonia_Americana_Av_Vallarta_y_Union");

  // Strictly Zero-Blue Colonia Americana PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Colonia_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracotta_Azotea_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Bronce_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.42, 0.32, 0.22, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_Vallarta", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Color Palette (strictly derived from WORK_QUEUE palette + warm tones)
  const colCream = hexToLinear("#E3D4BE");
  const colOchre = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colCharcoal = hexToLinear("#3B3734");
  const colGreen = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#D8914E");
  const colAsphalt = hexToLinear("#2E2A27");
  const colSidewalk = hexToLinear("#CFC2B0");
  const colCurb = hexToLinear("#B7A792");
  const colTactileYellow = hexToLinear("#E2A926");
  const colRoofWhite = hexToLinear("#E7DFD2");
  const colRoofTerra = hexToLinear("#A14C30");
  const colGlass = hexToLinear("#4F3B29");
  const colWood = hexToLinear("#7A4A2E");
  const colWarmGlow = hexToLinear("#FFB74D");
  const colSteel = hexToLinear("#8E8378");
  const colCollector = hexToLinear("#5C4332");
  const colTinaco = hexToLinear("#4A403A");
  const colBark = hexToLinear("#4A3628");
  const colPrimavera = hexToLinear("#D9A726");
  const colTabachin = hexToLinear("#C85532");
  const colJacarandaWarm = hexToLinear("#7E5468"); // warm-muted plum (R > B, zero cool-blue)
  const colFoliageDark = hexToLinear("#2D6A4F");

  const nodeMap = new Map();

  // Shared dimensional constants (exact 68 x 18 x 92m envelope)
  const HALF_W = 34.0;      // X ∈ [-34, +34]
  const HALF_D = 46.0;      // Z ∈ [-46, +46]
  const BLOCK_HW = 27.0;    // Raised banqueta X ∈ [-27, +27]
  const BLOCK_HD = 34.0;    // Raised banqueta Z ∈ [-34, +34]
  const CURB_H = 0.16;      // Mandatory 0.16m raised concrete banqueta
  const CORNER_R = 3.2;     // Rounded curb corners

  // True open walkable entrance_main on +Z facade (Av. Vallarta)
  const ENTRANCE_X = 0.0;
  const ENTRANCE_Z = 28.0;
  const ENTRANCE_W = 4.2;   // >= 2.8m
  const ENTRANCE_H = 4.4;   // >= 3.4m
  const ENTRANCE_DEPTH = 6.0; // >= 4.8m

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "vallarta_asphalt_roadbed");
    const poolWalk = createPrimPool(grp, matConcrete, "vallarta_banqueta_016m");
    const poolIron = createPrimPool(grp, matIronBronze, "vallarta_drain_grates");

    // Continuous asphalt roadbed cleanly resting at Y = 0.000
    const mbR = poolRoad.get(256);
    mbR.addFlatQuad(
      [-HALF_W, 0.0, HALF_D],
      [HALF_W, 0.0, HALF_D],
      [HALF_W, 0.0, -HALF_D],
      [-HALF_W, 0.0, -HALF_D],
      colAsphalt,
      { groundY: 0.0, uvScale: 0.12 }
    );

    // Subtle warm-amber dashed lane markings along Av. Vallarta (+Z and -Z streets)
    const mbM = poolWalk.get(800);
    for (const roadZ of [-40.0, 40.0]) {
      for (let x = -30.0; x <= 30.0; x += 5.5) {
        mbM.addBox(x, 0.006, roadZ, 2.8, 0.012, 0.16, colTactileYellow, { groundY: 0.0 });
      }
      // Crosswalk zebra stripes at East & West Av. Union crossings
      for (const cwX of [-29.6, 29.6]) {
        for (let iz = -4.2; iz <= 4.2; iz += 1.2) {
          mbM.addBox(cwX, 0.006, roadZ + iz, 3.0, 0.012, 0.55, shadeColor(colCream, 0.96), { groundY: 0.0 });
        }
      }
    }
    // North-south crosswalk dashes on cross street edges
    for (const roadX of [-30.5, 30.5]) {
      for (let z = -30.0; z <= 30.0; z += 5.5) {
        mbM.addBox(roadX, 0.006, z, 0.16, 0.012, 2.6, colTactileYellow, { groundY: 0.0 });
      }
    }

    // Continuous 0.16m raised rounded-corner banqueta with beveled curbs
    addRoundedSlab(poolWalk, 0, 0, BLOCK_HW, BLOCK_HD, CORNER_R, 0.0, CURB_H, 12, colSidewalk, colCurb, {
      bevel: 0.04,
      groundY: 0.0,
      uvScale: 0.25,
    });

    // Sidewalk stone expansion joints / decorative grid inlays (avoids z-fighting via +0.008)
    for (let x = -22; x <= 22; x += 4.4) {
      poolWalk.get(40).addBox(x, CURB_H + 0.006, 31.0, 0.08, 0.012, 5.8, shadeColor(colCurb, 0.85), { groundY: 0.0 });
      poolWalk.get(40).addBox(x, CURB_H + 0.006, -31.0, 0.08, 0.012, 5.8, shadeColor(colCurb, 0.85), { groundY: 0.0 });
    }
    // Central Andador pedestrian plaza paving (Z ∈ [-3.5, +3.5])
    poolWalk.get(120).addBox(0, CURB_H + 0.012, 0, 44.0, 0.024, 6.8, shadeColor(colCream, 0.92), { groundY: CURB_H });
    for (let x = -20; x <= 20; x += 4.0) {
      poolWalk.get(40).addBox(x, CURB_H + 0.026, 0, 0.18, 0.01, 6.6, shadeColor(colOchre, 0.85), { groundY: CURB_H });
    }

    // Storm drain grates tucked cleanly in asphalt gutter along curbs
    const drainPositions = [
      [-16, 34.4], [16, 34.4], [-16, -34.4], [16, -34.4],
      [-27.4, -22], [-27.4, 22], [27.4, -22], [27.4, 22],
    ];
    for (const [dx, dz] of drainPositions) {
      const isZ = Math.abs(dz) > 30;
      const sx = isZ ? 1.4 : 0.65;
      const sz = isZ ? 0.65 : 1.4;
      poolIron.get(80).addBox(dx, 0.012, dz, sx, 0.024, sz, colCharcoal, { groundY: 0.0 });
      for (let i = -2; i <= 2; i++) {
        if (isZ) {
          poolIron.get(24).addBox(dx + i * 0.24, 0.028, dz, 0.05, 0.01, sz - 0.08, shadeColor(colSteel, 0.72), { groundY: 0.0 });
        } else {
          poolIron.get(24).addBox(dx, 0.028, dz + i * 0.24, sx - 0.08, 0.01, 0.05, shadeColor(colSteel, 0.72), { groundY: 0.0 });
        }
      }
    }

    nodeMap.set(
      "Sidewalk_Banqueta_016m_BeveledCurb",
      scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index })
    );
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "vallarta_corner_ramps");
    const poolTactile = createPrimPool(grp, matConcrete, "vallarta_tactile_domes");

    // 8 ramps: 2 at each of the 4 rounded corners
    const rampConfigs = [
      // South-East (+X, +Z)
      { x: 22.8, z: 33.8, yaw: 0 },
      { x: 26.8, z: 29.8, yaw: Math.PI * 0.5 },
      // South-West (-X, +Z)
      { x: -22.8, z: 33.8, yaw: 0 },
      { x: -26.8, z: 29.8, yaw: -Math.PI * 0.5 },
      // North-East (+X, -Z)
      { x: 22.8, z: -33.8, yaw: Math.PI },
      { x: 26.8, z: -29.8, yaw: Math.PI * 0.5 },
      // North-West (-X, -Z)
      { x: -22.8, z: -33.8, yaw: Math.PI },
      { x: -26.8, z: -29.8, yaw: -Math.PI * 0.5 },
    ];

    for (const rc of rampConfigs) {
      const c = Math.cos(rc.yaw);
      const s = Math.sin(rc.yaw);
      const xf = (lx, ly, lz) => [rc.x + lx * c + lz * s, ly, rc.z - lx * s + lz * c];

      const rw = 1.65;
      const rl = 1.45;
      // Sloped concrete ramp quad
      poolRamp.get(24).addFlatQuad(
        xf(-rw * 0.5, CURB_H + 0.008, -rl * 0.5),
        xf(rw * 0.5, CURB_H + 0.008, -rl * 0.5),
        xf(rw * 0.5, 0.015, rl * 0.5),
        xf(-rw * 0.5, 0.015, rl * 0.5),
        shadeColor(colCurb, 1.04),
        { groundY: 0.0 }
      );
      // Flared cheek wings
      for (const sx of [-1, 1]) {
        poolRamp.get(24).addFlatQuad(
          xf(sx * rw * 0.5, CURB_H + 0.008, -rl * 0.5),
          xf(sx * (rw * 0.5 + 0.42), CURB_H + 0.008, -rl * 0.5),
          xf(sx * (rw * 0.5 + 0.42), CURB_H + 0.008, rl * 0.5),
          xf(sx * rw * 0.5, 0.015, rl * 0.5),
          shadeColor(colCurb, 0.90),
          { groundY: 0.0 }
        );
      }
      // Yellow tactile warning pad
      const [px, py, pz] = xf(0, 0.045, rl * 0.16);
      poolTactile.get(24).addBox(px, py, pz, rw - 0.14, 0.025, 0.56, colTactileYellow, { yaw: rc.yaw, groundY: 0.0 });
      // Tactile blister studs (5x10 truncated domes per ramp)
      const mbD = poolTactile.get(600);
      for (let ix = 0; ix < 10; ix++) {
        const lx = -rw * 0.40 + (ix * (rw * 0.80)) / 9;
        for (let iz = 0; iz < 4; iz++) {
          const lz = rl * 0.02 + iz * 0.11;
          const [dx, dy, dz] = xf(lx, 0.056, lz);
          mbD.addCylinder(dx, dy, dz, 0.024, 0.015, 0.022, 6, shadeColor(colTactileYellow, 1.08), { groundY: 0.0 });
        }
      }
    }

    nodeMap.set(
      "Wheelchair_Tactile_Corner_Ramps",
      scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index })
    );
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "vallarta_driveway_aprons");
    const poolIron = createPrimPool(grp, matIronBronze, "vallarta_apron_drains");

    const aprons = [
      { x: -25.4, z: -14.0, sign: -1 },
      { x: -25.4, z: 14.0, sign: -1 },
      { x: 25.4, z: -14.0, sign: 1 },
      { x: 25.4, z: 14.0, sign: 1 },
    ];

    for (const ap of aprons) {
      const aw = 4.6; // along Z
      const al = 3.2; // along X
      const xOuter = ap.x + ap.sign * (al * 0.5);
      const xInner = ap.x - ap.sign * (al * 0.5);
      // Sloped concrete driveway apron
      poolApron.get(40).addFlatQuad(
        [xInner, CURB_H + 0.008, ap.z - aw * 0.5],
        [xOuter, 0.015, ap.z - aw * 0.5],
        [xOuter, 0.015, ap.z + aw * 0.5],
        [xInner, CURB_H + 0.008, ap.z + aw * 0.5],
        shadeColor(colSidewalk, 0.88),
        { groundY: 0.0 }
      );
      // Side apron cheek curbs
      for (const sz of [-1, 1]) {
        const cz = ap.z + sz * (aw * 0.5 + 0.14);
        poolApron.get(24).addBox(ap.x, CURB_H * 0.5 + 0.01, cz, al, CURB_H + 0.02, 0.28, shadeColor(colCurb, 0.92), { groundY: 0.0 });
      }
      // Recessed threshold trench drain
      poolIron.get(80).addBox(xInner - ap.sign * 0.22, CURB_H + 0.012, ap.z, 0.32, 0.02, aw - 0.2, colCharcoal, { groundY: CURB_H });
      for (let i = -8; i <= 8; i++) {
        poolIron.get(24).addBox(xInner - ap.sign * 0.22, CURB_H + 0.024, ap.z + i * 0.24, 0.26, 0.008, 0.05, colSteel, { groundY: CURB_H });
      }
    }

    nodeMap.set(
      "Recessed_Driveway_Aprons",
      scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index })
    );
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "vallarta_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matIronBronze, "vallarta_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "vallarta_jacaranda_primavera_trees");

    // All pits strictly INSIDE the 0.16m raised banqueta (clear of asphalt, aprons, ramps, & entrance_main X=0,Z=28)
    const pits = [
      // South +Z banqueta (Z = 31.2)
      [-20.0, 31.2], [-12.5, 31.2], [-6.2, 31.2], [6.2, 31.2], [12.5, 31.2], [20.0, 31.2],
      // North -Z banqueta (Z = -31.2)
      [-19.5, -31.2], [-9.8, -31.2], [0.0, -31.2], [9.8, -31.2], [19.5, -31.2],
      // Side banquetas (strictly clear of aprons at Z = ±14)
      [-24.4, 0.0], [24.4, 0.0],
      // Central Andador plaza feature planters
      [-12.0, 0.0], [12.0, 0.0],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz] = pits[i];
      // Stone curb ring & cast bronze tree grate
      poolPit.get(220).addRing(tx, CURB_H, tz, 0.78, 1.05, 0.22, 16, colCurb, { groundY: CURB_H });
      poolGrate.get(220).addRing(tx, CURB_H + 0.015, tz, 0.34, 0.77, 0.025, 16, colCharcoal, { groundY: CURB_H });

      // Alternate Primavera (golden), Jacaranda (warm muted plum), Tabachin (coral-orange), & dark green canopy
      const mod = i % 4;
      const canopyCol =
        mod === 0 ? colJacarandaWarm
        : mod === 1 ? colPrimavera
        : mod === 2 ? colFoliageDark
        : colTabachin;

      poolTrees.get(4500).addTreeCluster(
        tx,
        CURB_H + 0.02,
        tz,
        2,
        0.78,
        7.8 + (i % 3) * 0.9,
        colBark,
        canopyCol,
        {
          seed: 12300 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: CURB_H,
        }
      );
    }

    nodeMap.set(
      "OffAsphalt_TreePits_Jacaranda_Primavera",
      scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index })
    );
  }

  // =========================================================================
  // 5. entrance_main (TRUE HOLLOW WALKABLE PORTAL on +Z Av. Vallarta facade)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "entrance_main_cantera_portal");
    const poolTrim = createPrimPool(grp, matFacade, "entrance_main_vestibule");
    const poolIron = createPrimPool(grp, matIronBronze, "entrance_main_bronze_canopy");
    const poolGlass = createPrimPool(grp, matWarmGlass, "entrance_main_glass");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_main_amber_lights");

    const halfW = ENTRANCE_W * 0.5; // 2.1m -> opening X ∈ [-2.1, +2.1]
    const zFront = ENTRANCE_Z;      // 28.0
    const zBack = ENTRANCE_Z - ENTRANCE_DEPTH; // 22.0
    const zMid = (zFront + zBack) * 0.5;
    const yBase = CURB_H;           // 0.16
    const yTop = yBase + ENTRANCE_H; // 4.56

    // Fluted cantera jamb pilasters flanking the OPEN doorway (never blocking X ∈ [-2.1, +2.1])
    for (const sx of [-1, 1]) {
      const px = ENTRANCE_X + sx * (halfW + 0.42);
      poolStone.get(200).addBox(px, yBase + 0.32, zFront + 0.18, 0.88, 0.64, 0.88, shadeColor(colCream, 0.92), { groundY: yBase });
      poolStone.get(200).addCylinder(px, yBase + 0.64, zFront + 0.18, 0.34, 0.31, ENTRANCE_H - 0.96, 12, colCream, { flutes: 8, groundY: yBase });
      poolStone.get(120).addBox(px, yTop - 0.16, zFront + 0.18, 0.92, 0.32, 0.92, shadeColor(colOchre, 0.95), { groundY: yBase });
      // Warm bronze wall sconce on jamb
      poolIron.get(80).addBox(ENTRANCE_X + sx * (halfW + 0.98), yBase + 2.35, zFront + 0.18, 0.18, 0.46, 0.18, colCharcoal, { groundY: yBase });
      poolGlow.get(60).addCylinder(ENTRANCE_X + sx * (halfW + 0.98), yBase + 2.40, zFront + 0.24, 0.08, 0.10, 0.28, 6, colWarmGlow, { groundY: yBase });
    }

    // Molded lintel & stepped pediment above yTop (strictly above opening!)
    poolStone.get(120).addBox(ENTRANCE_X, yTop + 0.32, zFront + 0.22, ENTRANCE_W + 2.1, 0.64, 0.92, colCream, { groundY: yBase });
    poolStone.get(120).addCorniceProfile(ENTRANCE_X - (halfW + 1.25), yTop + 0.64, zFront + 0.22, ENTRANCE_W + 2.5, 0.72, null, colOchre, { groundY: yBase });

    // Sculpted bronze & warm glass cantilevered marquee canopy projecting to Z = 30.8
    const canY = yBase + 3.85;
    poolIron.get(120).addBox(ENTRANCE_X, canY, zFront + 1.45, ENTRANCE_W + 1.8, 0.16, 2.75, colCharcoal, { groundY: yBase });
    poolGlass.get(60).addBox(ENTRANCE_X, canY + 0.05, zFront + 1.45, ENTRANCE_W + 1.3, 0.08, 2.25, colGlass, { groundY: yBase });
    // Diagonal tie-rods supporting canopy
    for (const sx of [-1, 1]) {
      poolIron.get(80).addTube(
        [
          [ENTRANCE_X + sx * (halfW + 0.55), canY + 0.06, zFront + 2.55],
          [ENTRANCE_X + sx * (halfW + 0.55), canY + 1.35, zFront + 0.08],
        ],
        0.032,
        6,
        colCharcoal,
        { groundY: yBase }
      );
    }
    // Warm amber marquee under-lights
    for (let ix = -1.5; ix <= 1.5; ix += 1.0) {
      poolGlow.get(40).addBox(ENTRANCE_X + ix, canY - 0.09, zFront + 1.45, 0.26, 0.03, 0.26, colWarmGlow, { groundY: yBase });
    }

    // Hollow walkable vestibule interior: floor at Y=0.16, side walls, coffered ceiling, back double doors
    poolTrim.get(80).addBox(ENTRANCE_X, yBase + 0.02, zMid, ENTRANCE_W + 0.12, 0.04, ENTRANCE_DEPTH, shadeColor(colCream, 0.88), { groundY: yBase });
    for (const sx of [-1, 1]) {
      poolTrim.get(80).addBox(ENTRANCE_X + sx * (halfW + 0.14), yBase + ENTRANCE_H * 0.5, zMid, 0.28, ENTRANCE_H, ENTRANCE_DEPTH, shadeColor(colCream, 0.90), { groundY: yBase });
      // Interior wainscot band
      poolStone.get(60).addBox(ENTRANCE_X + sx * (halfW + 0.01), yBase + 0.65, zMid, 0.06, 1.3, ENTRANCE_DEPTH - 0.2, shadeColor(colOchre, 0.88), { groundY: yBase });
    }
    // Vestibule ceiling + recessed warm-amber OLED cove strips
    poolTrim.get(60).addBox(ENTRANCE_X, yTop - 0.08, zMid, ENTRANCE_W + 0.4, 0.16, ENTRANCE_DEPTH, shadeColor(colCream, 0.94), { groundY: yBase });
    for (const tz of [zFront - 1.5, zFront - 3.2, zFront - 4.8]) {
      poolGlow.get(40).addBox(ENTRANCE_X, yTop - 0.18, tz, ENTRANCE_W - 0.8, 0.04, 0.22, colWarmGlow, { groundY: yBase });
    }
    // Back interior bronze-framed double entry doors at Z = 22.0
    poolTrim.get(60).addBox(ENTRANCE_X, yBase + ENTRANCE_H * 0.5, zBack - 0.14, ENTRANCE_W + 0.56, ENTRANCE_H, 0.28, colTerra, { groundY: yBase });
    for (const sx of [-1, 1]) {
      poolGlass.get(40).addBox(ENTRANCE_X + sx * 0.92, yBase + 1.55, zBack + 0.02, 1.25, 2.75, 0.06, colGlass, { groundY: yBase });
      poolIron.get(40).addBox(ENTRANCE_X + sx * 0.92, yBase + 1.55, zBack + 0.04, 1.35, 2.85, 0.05, colCharcoal, { groundY: yBase });
      poolIron.get(24).addCylinder(ENTRANCE_X + sx * 0.18, yBase + 1.05, zBack + 0.11, 0.025, 0.025, 0.65, 6, colAmber, { groundY: yBase });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Bay definitions for North & South stepped Colonia Americana blocks
  // X spans [-22, +22] (44m total across 5 distinct stepped bays)
  const northBays = [
    { x0: -22.0, x1: -13.4, h: 11.2, col: colOchre, roofType: "terra" },
    { x0: -13.4, x1: -5.2, h: 14.6, col: colCream, roofType: "white" },
    { x0: -5.2, x1: 5.2, h: 16.0, col: colTerra, roofType: "terra" },
    { x0: 5.2, x1: 13.6, h: 13.2, col: colCream, roofType: "white" },
    { x0: 13.6, x1: 22.0, h: 10.0, col: colOchre, roofType: "terra" },
  ];
  const southBays = [
    { x0: -22.0, x1: -13.6, h: 10.4, col: colCream, roofType: "white" },
    { x0: -13.6, x1: -5.6, h: 13.8, col: colOchre, roofType: "terra" },
    { x0: -5.6, x1: 5.6, h: 16.4, col: colCream, roofType: "white", hasEntrance: true },
    { x0: 5.6, x1: 13.6, h: 14.0, col: colTerra, roofType: "terra" },
    { x0: 13.6, x1: 22.0, h: 11.4, col: colOchre, roofType: "white" },
  ];

  // Helper to populate a stepped facade block
  function buildBlock(nodeName, bays, zMin, zMax, streetSign) {
    const grp = scene.createMeshGroup(nodeName);
    const poolWall = createPrimPool(grp, matFacade, `${nodeName}_walls`);
    const poolTrim = createPrimPool(grp, matConcrete, `${nodeName}_trim`);
    const poolIron = createPrimPool(grp, matIronBronze, `${nodeName}_iron`);
    const poolGlass = createPrimPool(grp, matWarmGlass, `${nodeName}_glass`);
    const poolTerra = createPrimPool(grp, matTerracotta, `${nodeName}_awnings`);

    const zCenter = (zMin + zMax) * 0.5;
    const zDepth = zMax - zMin;
    const zStreet = streetSign > 0 ? zMax : zMin;
    const zCourt = streetSign > 0 ? zMin : zMax;
    const dirStreet = streetSign > 0 ? "+Z" : "-Z";
    const dirCourt = streetSign > 0 ? "-Z" : "+Z";

    for (let bi = 0; bi < bays.length; bi++) {
      const b = bays[bi];
      const bw = b.x1 - b.x0;
      const bcx = (b.x0 + b.x1) * 0.5;
      const wallH = b.h - CURB_H;

      if (b.hasEntrance) {
        // SPLIT center bay strictly around hollow entrance_main (X ∈ [-2.1, +2.1], Y ∈ [0.16, 4.56], Z ∈ [22.0, 28.0])
        const openHalf = ENTRANCE_W * 0.5;
        const leftW = (ENTRANCE_X - openHalf) - b.x0;
        const rightW = b.x1 - (ENTRANCE_X + openHalf);
        const frontHalfD = ENTRANCE_DEPTH;
        const backD = zDepth - frontHalfD;

        // Back solid core behind Z = 22.0
        poolWall.get(80).addBox(bcx, CURB_H + wallH * 0.5, zMin + backD * 0.5, bw, wallH, backD, b.col, { groundY: CURB_H });
        // Left & right ground-level wing blocks flanking the hollow vestibule
        poolWall.get(80).addBox(b.x0 + leftW * 0.5, CURB_H + ENTRANCE_H * 0.5, zMax - frontHalfD * 0.5, leftW, ENTRANCE_H, frontHalfD, b.col, { groundY: CURB_H });
        poolWall.get(80).addBox(b.x1 - rightW * 0.5, CURB_H + ENTRANCE_H * 0.5, zMax - frontHalfD * 0.5, rightW, ENTRANCE_H, frontHalfD, b.col, { groundY: CURB_H });
        // Upper massing spanning above the hollow doorway (Y ≥ 4.56)
        const upperH = wallH - ENTRANCE_H;
        poolWall.get(80).addBox(bcx, CURB_H + ENTRANCE_H + upperH * 0.5, zMax - frontHalfD * 0.5, bw, upperH, frontHalfD, b.col, { groundY: CURB_H });

        // Rusticated cantera base plinth split around doorway!
        poolTrim.get(40).addBox(b.x0 + leftW * 0.5, CURB_H + 0.55, zStreet + streetSign * 0.06, leftW, 1.1, 0.16, shadeColor(colCurb, 0.96), { groundY: CURB_H });
        poolTrim.get(40).addBox(b.x1 - rightW * 0.5, CURB_H + 0.55, zStreet + streetSign * 0.06, rightW, 1.1, 0.16, shadeColor(colCurb, 0.96), { groundY: CURB_H });
      } else {
        // Solid main stepped bay massing
        poolWall.get(80).addBox(bcx, CURB_H + wallH * 0.5, zCenter, bw, wallH, zDepth, b.col, { groundY: CURB_H });
        // Rusticated cantera base plinth on street facade
        poolTrim.get(40).addBox(bcx, CURB_H + 0.55, zStreet + streetSign * 0.06, bw + 0.04, 1.1, 0.16, shadeColor(colCurb, 0.96), { groundY: CURB_H });
        // Ground-floor arcade row on street facade
        poolTrim.get(320).addArcadeRow(
          b.x0 + 0.4,
          CURB_H,
          zStreet + streetSign * 0.28,
          2,
          (bw - 0.8) * 0.5,
          3.95,
          0.55,
          0.52,
          shadeColor(colCream, 0.95),
          { groundY: CURB_H }
        );
        // Café terracotta fabric/metal awnings on ground-floor openings
        for (const ax of [bcx - bw * 0.24, bcx + bw * 0.24]) {
          poolTerra.get(40).addBox(ax, CURB_H + 3.15, zStreet + streetSign * 0.65, bw * 0.34, 0.10, 1.15, colTerra, { groundY: CURB_H });
        }
      }

      // Horizontal stringcourses at floor levels
      const floors = Math.max(2, Math.floor(wallH / 3.45));
      for (let fl = 1; fl < floors; fl++) {
        const fy = CURB_H + 4.55 + (fl - 1) * 3.35;
        if (fy > b.h - 0.6) continue;
        poolTrim.get(40).addBox(bcx, fy, zStreet + streetSign * 0.09, bw + 0.16, 0.22, 0.24, shadeColor(colCream, 0.98), { groundY: CURB_H });
        poolTrim.get(40).addBox(bcx, fy, zCourt - streetSign * 0.09, bw + 0.12, 0.20, 0.20, shadeColor(colCream, 0.96), { groundY: CURB_H });
      }

      // Crown cornice profile
      poolTrim.get(160).addCorniceProfile(b.x0 - 0.12, b.h - 0.32, zStreet + streetSign * 0.12, bw + 0.24, 0.55, null, colCream, { groundY: CURB_H });

      // Vertical pilasters marking bay edges
      for (const px of [b.x0 + 0.24, b.x1 - 0.24]) {
        poolTrim.get(40).addBox(px, CURB_H + wallH * 0.5, zStreet + streetSign * 0.08, 0.42, wallH, 0.22, shadeColor(colCream, 0.94), { groundY: CURB_H });
      }

      // Upper-story recessed windows & wrought-iron balconies (street & courtyard facades)
      const nCols = b.hasEntrance ? 3 : 2;
      for (let fl = 1; fl < floors; fl++) {
        const wy = CURB_H + 4.55 + (fl - 1) * 3.35 + 1.55;
        if (wy + 1.1 > b.h - 0.55) continue;
        for (let ci = 0; ci < nCols; ci++) {
          const wx = b.x0 + ((ci + 0.5) * bw) / nCols;
          addRecessedWindow(poolTrim, poolGlass, wx, wy, zStreet, 1.55, 2.05, dirStreet, colCream, colCurb, colGlass);
          addRecessedWindow(poolTrim, poolGlass, wx, wy, zCourt, 1.40, 1.85, dirCourt, colCream, colCurb, colGlass);
          if (fl === 1 || (fl === 2 && bi % 2 === 0)) {
            addBalconyZ(poolIron, poolTrim, wx, wy - 1.05, zStreet, 2.25, 0.92, streetSign, colCream, colCharcoal);
          }
        }
      }

      // Side-wall recessed windows on outer East/West end bays (X = ±22)
      if (bi === 0 || bi === bays.length - 1) {
        const endX = bi === 0 ? b.x0 : b.x1;
        const endDir = bi === 0 ? "-X" : "+X";
        for (let fl = 1; fl < floors; fl++) {
          const wy = CURB_H + 4.55 + (fl - 1) * 3.35 + 1.55;
          if (wy + 1.1 > b.h - 0.55) continue;
          for (let iz = 0; iz < 3; iz++) {
            const wz = zMin + ((iz + 0.5) * zDepth) / 3;
            addRecessedWindow(poolTrim, poolGlass, endX, wy, wz, 1.45, 1.95, endDir, colCream, colCurb, colGlass);
          }
        }
      }
    }

    nodeMap.set(nodeName, scene.addNode({ name: nodeName, mesh: grp.index }));
  }

  // =========================================================================
  // 6. North_Facade_Block_Stepped (Z ∈ [-28.0, -3.5], facing -Z)
  // =========================================================================
  buildBlock("North_Facade_Block_Stepped", northBays, -28.0, -3.5, -1);

  // =========================================================================
  // 7. South_Facade_Block_Stepped (Z ∈ [+3.5, +28.0], facing +Z with split entrance_main)
  // =========================================================================
  buildBlock("South_Facade_Block_Stepped", southBays, 3.5, 28.0, 1);

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolStone = createPrimPool(grp, matConcrete, "azotea_parapets_decks");
    const poolTerra = createPrimPool(grp, matTerracotta, "azotea_terracotta_tinacos");
    const poolMetal = createPrimPool(grp, matIronBronze, "azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azotea_skylights");

    const eqCols = {
      parapet: colCream,
      coping: colCurb,
      iron: colCharcoal,
      steel: colSteel,
      collector: colCollector,
      tinaco: colTinaco,
      hvac: shadeColor(colSteel, 0.85),
      glass: colGlass,
    };

    const allBlocks = [
      ...northBays.map((b, i) => ({ ...b, zMin: -28.0, zMax: -3.5, seed: i + 1 })),
      ...southBays.map((b, i) => ({ ...b, zMin: 3.5, zMax: 28.0, seed: i + 11 })),
    ];

    for (const blk of allBlocks) {
      const bw = blk.x1 - blk.x0;
      const bd = blk.zMax - blk.zMin;
      const bcx = (blk.x0 + blk.x1) * 0.5;
      const bcz = (blk.zMin + blk.zMax) * 0.5;
      const roofCol = blk.roofType === "terra" ? colRoofTerra : colRoofWhite;
      const targetPool = blk.roofType === "terra" ? poolTerra : poolStone;

      // Membrane / terracotta roof deck slab
      targetPool.get(40).addBox(bcx, blk.h + 0.04, bcz, bw - 0.12, 0.08, bd - 0.12, roofCol, { groundY: blk.h });
      // Parapets, skylights, solar heaters, tinacos, screened HVAC units
      addAzoteaEquipment(poolStone, poolMetal, poolTerra, poolGlass, bcx, blk.h, bcz, bw, bd, blk.seed, eqCols);
    }

    nodeMap.set(
      "Terracotta_White_Azoteas_Parapets",
      scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index })
    );
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIronBronze, "vallarta_lamps_bollards_signs");
    const poolWood = createPrimPool(grp, matTerracotta, "vallarta_benches_wood");
    const poolGlow = createPrimPool(grp, matWarmOled, "vallarta_oled_globes");
    const poolSign = createPrimPool(grp, matConcrete, "vallarta_sign_plates");

    // Streetlamp standards along all 4 banquetas (clear of entrance_main & driveway aprons)
    const lamps = [
      [-23.5, 32.0], [-9.2, 32.0], [9.2, 32.0], [23.5, 32.0],
      [-23.5, -32.0], [-5.2, -32.0], [5.2, -32.0], [23.5, -32.0],
      [-25.0, -25.0], [-25.0, 25.0], [25.0, -25.0], [25.0, 25.0],
      [-16.0, 0.0], [0.0, 0.0], [16.0, 0.0],
    ];
    for (const [lx, lz] of lamps) {
      addStreetlamp(poolIron, poolGlow, lx, CURB_H, lz, 4.85, colCharcoal, colWarmGlow);
    }

    // Pedestrian bollards protecting rounded corners & driveway edges
    const bollards = [
      [-25.4, 31.8], [-24.2, 32.8], [25.4, 31.8], [24.2, 32.8],
      [-25.4, -31.8], [-24.2, -32.8], [25.4, -31.8], [24.2, -32.8],
      [-3.4, 32.5], [3.4, 32.5],
      [-25.2, -16.8], [-25.2, -11.2], [-25.2, 11.2], [-25.2, 16.8],
      [25.2, -16.8], [25.2, -11.2], [25.2, 11.2], [25.2, 16.8],
    ];
    const mbB = poolIron.get(bollards.length * 100);
    for (const [bx, bz] of bollards) {
      mbB.addCylinder(bx, CURB_H, bz, 0.10, 0.09, 0.84, 10, colCharcoal, { groundY: CURB_H });
      mbB.addRing(bx, CURB_H + 0.66, bz, 0.08, 0.105, 0.06, 10, colAmber, { groundY: CURB_H });
      mbB.addCylinder(bx, CURB_H + 0.84, bz, 0.09, 0.03, 0.08, 10, colCharcoal, { groundY: CURB_H });
    }

    // Street corner blade signage poles ("Av. Vallarta" / "Av. Union")
    for (const [sx, sz] of [[-21.2, 32.4], [21.2, -32.4]]) {
      poolIron.get(80).addCylinder(sx, CURB_H, sz, 0.06, 0.055, 3.2, 8, colCharcoal, { groundY: CURB_H });
      poolSign.get(40).addBox(sx + 0.45, CURB_H + 2.95, sz, 1.05, 0.24, 0.06, colGreen, { groundY: CURB_H });
      poolSign.get(40).addBox(sx, CURB_H + 2.68, sz - 0.45, 0.06, 0.24, 1.05, colAmber, { groundY: CURB_H });
    }

    // Sidewalk & Andador plaza benches
    addBench(poolWood, poolIron, -9.2, CURB_H, 29.8, 0, colWood, colCharcoal);
    addBench(poolWood, poolIron, 9.2, CURB_H, 29.8, 0, colWood, colCharcoal);
    addBench(poolWood, poolIron, -6.5, CURB_H, 0.0, 0, colWood, colCharcoal);
    addBench(poolWood, poolIron, 6.5, CURB_H, 0.0, 0, colWood, colCharcoal);
    addBench(poolWood, poolIron, -14.5, CURB_H, -29.8, Math.PI, colWood, colCharcoal);
    addBench(poolWood, poolIron, 14.5, CURB_H, -29.8, Math.PI, colWood, colCharcoal);

    // Cylindrical slatted trash receptacles
    for (const [rx, rz] of [[-16.0, 30.2], [16.0, 30.2], [-4.5, -29.8], [4.5, -29.8]]) {
      poolIron.get(100).addCylinder(rx, CURB_H, rz, 0.26, 0.28, 0.86, 12, colCharcoal, { groundY: CURB_H });
      poolIron.get(60).addRing(rx, CURB_H + 0.72, rz, 0.22, 0.30, 0.08, 12, colAmber, { groundY: CURB_H });
    }

    nodeMap.set(
      "Streetlamps_Bollards_Signage",
      scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index })
    );
  }

  // Assemble hierarchical root node ONCE (strictly no mesh on root, no duplicate node names)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildNames = [...nonRootParts];
  if (!allChildNames.includes("entrance_main")) {
    allChildNames.push("entrance_main");
  }

  const orderedChildren = allChildNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;
  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: ENTRANCE_X,
      localZ: ENTRANCE_Z,
      widthM: ENTRANCE_W,
      heightM: ENTRANCE_H,
      hollowDepthM: ENTRANCE_DEPTH,
    },
  ];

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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC123();
