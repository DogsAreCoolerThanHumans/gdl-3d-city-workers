#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C92
 * Vallarta Universidad Bloque Naciones Unidas Oriente (Zapopan / Guadalajara)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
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
const SHARD_ID = "C92";
const BUILDER_NAME = "build_C92.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Naciones Unidas";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? raw.queue ?? []);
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

function addBeveledSlab(pool, cx, y0, cz, sx, h, sz, bevel, rgba, opts = {}) {
  const mb = pool.get(160);
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const bx = Math.min(bevel, hx * 0.25);
  const bz = Math.min(bevel, hz * 0.25);
  const y1 = y0 + h;
  const ym = y1 - Math.min(bevel * 0.7, h * 0.35);

  // Lower vertical wall
  mb.addBox(cx, y0 + (ym - y0) * 0.5, cz, sx, ym - y0, sz, rgba, {
    ...opts,
    skipBottom: true,
  });

  // Top flat deck inset by bevel
  const topRgba = shadeColor(rgba, 1.03);
  mb.addFlatQuad(
    [cx - hx + bx, y1, cz + hz - bz],
    [cx + hx - bx, y1, cz + hz - bz],
    [cx + hx - bx, y1, cz - hz + bz],
    [cx - hx + bx, y1, cz - hz + bz],
    topRgba,
    opts
  );

  // 4 beveled curb slope faces
  const curbC = shadeColor(rgba, 0.96);
  // +Z
  mb.addFlatQuad(
    [cx - hx, ym, cz + hz],
    [cx + hx, ym, cz + hz],
    [cx + hx - bx, y1, cz + hz - bz],
    [cx - hx + bx, y1, cz + hz - bz],
    curbC,
    opts
  );
  // -Z
  mb.addFlatQuad(
    [cx + hx, ym, cz - hz],
    [cx - hx, ym, cz - hz],
    [cx - hx + bx, y1, cz - hz + bz],
    [cx + hx - bx, y1, cz - hz + bz],
    curbC,
    opts
  );
  // +X
  mb.addFlatQuad(
    [cx + hx, ym, cz + hz],
    [cx + hx, ym, cz - hz],
    [cx + hx - bx, y1, cz - hz + bz],
    [cx + hx - bx, y1, cz + hz - bz],
    curbC,
    opts
  );
  // -X
  mb.addFlatQuad(
    [cx - hx, ym, cz - hz],
    [cx - hx, ym, cz + hz],
    [cx - hx + bx, y1, cz + hz - bz],
    [cx - hx + bx, y1, cz - hz + bz],
    curbC,
    opts
  );
}

function addWindowBay(poolWall, poolTrim, poolGlass, poolIron, cx, yBase, cz, width, height, faceDir, opts = {}) {
  // faceDir: "+Z", "-Z", "+X", "-X"
  const rotMap = { "+Z": 0, "-Z": Math.PI, "+X": Math.PI * 0.5, "-X": -Math.PI * 0.5 };
  const yaw = rotMap[faceDir] ?? 0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, yBase + ly, cz - lx * sy + lz * cy];

  const trimC = opts.trimColor ?? hexToLinear("#F2EFE9");
  const glassC = opts.glassColor ?? hexToLinear("#4A3F34");
  const ironC = opts.ironColor ?? hexToLinear("#2A2623");
  const wallC = opts.wallColor ?? hexToLinear("#D6C5AA");
  const recess = opts.recess ?? 0.22;
  const frameT = 0.09;
  const hasBalcony = Boolean(opts.balcony);

  const mbW = poolWall.get(200);
  const mbT = poolTrim.get(320);
  const mbG = poolGlass.get(160);

  // Recessed interior dark surround box
  const gp = xform(0, height * 0.5, -recess * 0.65);
  mbG.addBox(gp[0], gp[1], gp[2], width - frameT * 1.6, height - frameT * 1.6, 0.06, glassC, { yaw, aoStrength: 0.22 });

  // Vertical mullion + horizontal transom bars
  const mPos = xform(0, height * 0.5, -recess * 0.35);
  mbT.addBox(mPos[0], mPos[1], mPos[2], 0.06, height - frameT * 1.2, 0.07, shadeColor(trimC, 0.9), { yaw });
  const tPos = xform(0, height * 0.62, -recess * 0.35);
  mbT.addBox(tPos[0], tPos[1], tPos[2], width - frameT * 1.2, 0.06, 0.07, shadeColor(trimC, 0.9), { yaw });

  // Molded outer frame: left, right, top lintel, projecting sill (also serves as reveal)
  const lPos = xform(-width * 0.5 + frameT * 0.5, height * 0.5, 0.02);
  const rPos = xform(width * 0.5 - frameT * 0.5, height * 0.5, 0.02);
  const topPos = xform(0, height - frameT * 0.5, 0.05);
  const sillPos = xform(0, -0.05, 0.11);
  mbT.addBox(lPos[0], lPos[1], lPos[2], frameT, height, recess + 0.06, trimC, { yaw });
  mbT.addBox(rPos[0], rPos[1], rPos[2], frameT, height, recess + 0.06, trimC, { yaw });
  mbT.addBox(topPos[0], topPos[1], topPos[2], width + 0.18, frameT * 1.45, 0.24, shadeColor(trimC, 1.03), { yaw });
  mbT.addBox(sillPos[0], sillPos[1], sillPos[2], width + 0.22, 0.11, 0.30, shadeColor(wallC, 0.95), { yaw });

  // Optional wrought-iron balcony with slab, corbels, and vertical balusters
  if (hasBalcony) {
    const mbI = poolIron.get(520);
    const bDepth = opts.balconyDepth ?? 0.68;
    const bW = width + 0.36;
    const slabPos = xform(0, -0.10, bDepth * 0.5);
    mbT.addBox(slabPos[0], slabPos[1], slabPos[2], bW, 0.14, bDepth, shadeColor(trimC, 0.96), { yaw });

    // Support corbels under slab
    for (const sx of [-bW * 0.36, bW * 0.36]) {
      const cPos = xform(sx, -0.26, bDepth * 0.34);
      mbT.addBox(cPos[0], cPos[1], cPos[2], 0.14, 0.20, bDepth * 0.62, shadeColor(trimC, 0.88), { yaw });
    }

    const railH = 0.92;
    // Top & bottom iron rails
    const rTopF = xform(0, railH, bDepth - 0.04);
    const rBotF = xform(0, 0.06, bDepth - 0.04);
    mbI.addBox(rTopF[0], rTopF[1], rTopF[2], bW - 0.06, 0.045, 0.045, ironC, { yaw });
    mbI.addBox(rBotF[0], rBotF[1], rBotF[2], bW - 0.06, 0.04, 0.04, ironC, { yaw });
    for (const side of [-1, 1]) {
      const sTop = xform(side * (bW * 0.5 - 0.03), railH, bDepth * 0.5);
      mbI.addBox(sTop[0], sTop[1], sTop[2], 0.045, 0.045, bDepth, ironC, { yaw });
    }
    // Vertical balusters
    const nBal = Math.max(4, Math.round(bW / 0.38));
    for (let i = 0; i <= nBal; i++) {
      const lx = -bW * 0.5 + 0.04 + (i / nBal) * (bW - 0.08);
      const bPos = xform(lx, railH * 0.5, bDepth - 0.04);
      mbI.addBox(bPos[0], bPos[1], bPos[2], 0.03, railH, 0.03, ironC, { yaw });
    }
    // Side balusters
    for (const side of [-1, 1]) {
      for (let j = 1; j <= 2; j++) {
        const lz = (j / 3) * bDepth;
        const bPos = xform(side * (bW * 0.5 - 0.03), railH * 0.5, lz);
        mbI.addBox(bPos[0], bPos[1], bPos[2], 0.025, railH, 0.025, ironC, { yaw });
      }
    }
  }
}

function addDetailedBuilding(pools, spec) {
  const {
    cx, cz, w, d, yBase = 0.16, floors, floorH = 3.25,
    wallCol, trimCol, accentCol, glassCol, ironCol,
    groundOpenArcade = false, skipSouthPortalWidth = 0,
    corniceEvery = 1,
  } = spec;

  const totalH = floors * floorH;
  const mbWall = pools.wall.get(360);
  const mbTrim = pools.trim.get(360);

  if (skipSouthPortalWidth > 0) {
    // South block central volume: leave TRUE OPEN hollow portal at localX in [-w/2, +w/2], +Z facade
    const portalW = skipSouthPortalWidth;
    const portalH = 4.0;
    const sideW = (w - portalW) * 0.5;
    const vestibuleDepth = 6.0;

    // Upper volume above ground-floor portal (floors 2..N)
    const upperH = totalH - portalH;
    if (upperH > 0.1) {
      mbWall.addBox(cx, yBase + portalH + upperH * 0.5, cz, w, upperH, d, wallCol, { groundY: 0.0 });
    }
    // Left and right solid ground-floor masses flanking the portal
    mbWall.addBox(cx - portalW * 0.5 - sideW * 0.5, yBase + portalH * 0.5, cz, sideW, portalH, d, wallCol, { groundY: 0.0 });
    mbWall.addBox(cx + portalW * 0.5 + sideW * 0.5, yBase + portalH * 0.5, cz, sideW, portalH, d, wallCol, { groundY: 0.0 });
    // Solid rear wall behind the 6.0m deep hollow vestibule
    const rearD = Math.max(2.0, d - vestibuleDepth);
    mbWall.addBox(cx, yBase + portalH * 0.5, cz - vestibuleDepth * 0.5, portalW, portalH, rearD, shadeColor(wallCol, 0.94), { groundY: 0.0 });
  } else {
    // Standard stepped building shell
    mbWall.addBox(cx, yBase + totalH * 0.5, cz, w, totalH, d, wallCol, { groundY: 0.0 });
  }

  // Base cantera/dark stone plinth band (split around south portal if needed!)
  const plinthH = 0.68;
  const plinthCol = shadeColor(accentCol, 0.85);
  if (skipSouthPortalWidth > 0) {
    const sideW = (w - skipSouthPortalWidth) * 0.5;
    mbTrim.addBox(cx - skipSouthPortalWidth * 0.5 - sideW * 0.5, yBase + plinthH * 0.5, cz + d * 0.5 - 0.12, sideW + 0.12, plinthH, 0.36, plinthCol, { groundY: 0.0 });
    mbTrim.addBox(cx + skipSouthPortalWidth * 0.5 + sideW * 0.5, yBase + plinthH * 0.5, cz + d * 0.5 - 0.12, sideW + 0.12, plinthH, 0.36, plinthCol, { groundY: 0.0 });
    mbTrim.addBox(cx, yBase + plinthH * 0.5, cz - d * 0.5 + 0.12, w + 0.18, plinthH, 0.36, plinthCol, { groundY: 0.0 });
  } else {
    mbTrim.addBox(cx, yBase + plinthH * 0.5, cz, w + 0.20, plinthH, d + 0.20, plinthCol, { groundY: 0.0 });
  }

  // Horizontal stringcourse moldings & roofline cornice (never cross ground-floor portal!)
  for (let f = 1; f <= floors; f++) {
    const sy = yBase + f * floorH;
    if (f === floors) {
      pools.trim.get(400).addCorniceProfile(cx, sy - 0.24, cz, w, 0.38, null, trimCol, {
        wrapRect: [w + 0.12, d + 0.12],
        height: 0.42,
        groundY: 0.0,
      });
    } else if (corniceEvery > 0 && f % corniceEvery === 0) {
      const m = pools.trim.get(200);
      m.addBox(cx, sy, cz, w + 0.26, 0.22, d + 0.26, shadeColor(trimCol, 0.96), { groundY: 0.0 });
    }
  }

  // Corner pilasters for architectural depth
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mbTrim.addBox(
        cx + sx * (w * 0.5 - 0.18),
        yBase + totalH * 0.5,
        cz + sz * (d * 0.5 - 0.18),
        0.48,
        totalH,
        0.48,
        shadeColor(trimCol, 0.94),
        { groundY: 0.0 }
      );
    }
  }

  // Populate windows + wrought-iron balconies on +Z, -Z, +X, -X facades
  const baySpacing = 4.25;
  const nxBays = Math.max(2, Math.floor((w - 2.0) / baySpacing));
  const nzBays = Math.max(2, Math.floor((d - 2.0) / baySpacing));
  const xStep = (w - 2.0) / nxBays;
  const zStep = (d - 2.0) / nzBays;

  for (let f = 0; f < floors; f++) {
    const wy = yBase + f * floorH + (f === 0 ? 1.05 : 0.95);
    const wh = f === 0 ? 2.10 : 1.95;
    const isBalc = f >= 1;

    // +Z and -Z faces
    for (let i = 0; i < nxBays; i++) {
      const wx = cx - (w - 2.0) * 0.5 + (i + 0.5) * xStep;
      // +Z face: skip ground floor center if portal opens here
      if (!(f === 0 && skipSouthPortalWidth > 0 && Math.abs(wx - cx) < skipSouthPortalWidth * 0.5 + 1.0)) {
        addWindowBay(pools.wall, pools.trim, pools.glass, pools.iron, wx, wy, cz + d * 0.5, 1.65, wh, "+Z", {
          trimColor: trimCol, glassColor: glassCol, ironColor: ironCol, wallColor: wallCol,
          balcony: isBalc && (i % 2 === 0),
        });
      }
      // -Z face
      addWindowBay(pools.wall, pools.trim, pools.glass, pools.iron, wx, wy, cz - d * 0.5, 1.65, wh, "-Z", {
        trimColor: trimCol, glassColor: glassCol, ironColor: ironCol, wallColor: wallCol,
        balcony: isBalc && (i % 3 === 1),
      });
    }

    // +X and -X faces
    for (let j = 0; j < nzBays; j++) {
      const wz = cz - (d - 2.0) * 0.5 + (j + 0.5) * zStep;
      addWindowBay(pools.wall, pools.trim, pools.glass, pools.iron, cx + w * 0.5, wy, wz, 1.65, wh, "+X", {
        trimColor: trimCol, glassColor: glassCol, ironColor: ironCol, wallColor: wallCol,
        balcony: isBalc && (j % 3 === 0),
      });
      addWindowBay(pools.wall, pools.trim, pools.glass, pools.iron, cx - w * 0.5, wy, wz, 1.65, wh, "-X", {
        trimColor: trimCol, glassColor: glassCol, ironColor: ironCol, wallColor: wallCol,
        balcony: isBalc && (j % 3 === 1),
      });
    }
  }

  // Optional ground-floor arcade overhang on central street face
  if (groundOpenArcade) {
    const faceZ = cz < 0 ? cz + d * 0.5 + 0.45 : cz - d * 0.5 - 0.45;
    const count = Math.max(2, Math.floor(w / 4.2));
    pools.trim.get(1600).addArcadeRow(cx, yBase, faceZ, count, w / count, Math.min(3.55, floorH), 0.72, 0.52, shadeColor(trimCol, 0.96), {
      segs: 8,
      keystone: true,
      groundY: 0.0,
    });
  }

  return { cx, cz, w, d, roofY: yBase + totalH };
}

function buildC92() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C92_Vallarta_Universidad_Bloque_Naciones_Unidas_Oriente");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Banquetas_Asfalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matFacade = scene.addMaterial("Fachadas_Stucco_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTrim = scene.addMaterial("Molduras_Blanco_Cal_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Solar", {
    baseColorFactor: [0.34, 0.29, 0.24, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.62, 0.16],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json + Warm Zero-Blue accents
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colAsphalt = hexToLinear("#4A4845");
  const colAsphaltDark = hexToLinear("#383532");
  const colSidewalk = hexToLinear("#CDC6B8");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7D56");
  const colAmber = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#E6A635");
  const colBronze = hexToLinear("#8C6239");
  const colIron = hexToLinear("#2A2623");
  const colGlass = hexToLinear("#473C32");
  const colTrunk = hexToLinear("#4E3828");
  const colJacaranda = hexToLinear("#9A6B84"); // Warm mauve-plum jacaranda (zero cool-blue)
  const colPrimavera = hexToLinear("#E8AE3B"); // Warm golden primavera
  const colSoil = hexToLinear("#463526");
  const colWood = hexToLinear("#7A4E2D");

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (base asphalt Y=0.000 + 0.16m raised banquetas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matConcrete, "c92_roadbed");
    const poolCurb = createPrimPool(grp, matTrim, "c92_banquetas");
    const poolIron = createPrimPool(grp, matIron, "c92_drain_covers");

    // Full parcel asphalt base strictly resting at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.01, 0, 68.0, 0.02, 92.0, colAsphaltDark, { groundY: 0.0 });

    // Av. Naciones Unidas frontage avenue (+Z: Z in [+34, +46]) lane markings & crosswalk
    const mbMark = poolCurb.get(1600);
    for (let x = -31; x <= 31; x += 6.0) {
      mbMark.addBox(x, 0.024, 40.0, 2.8, 0.008, 0.18, colWhite, { groundY: 0.0 });
    }
    // Crosswalk zebra stripes aligned with entrance_main (X = 0)
    for (let i = -3; i <= 3; i++) {
      mbMark.addBox(i * 0.72, 0.024, 36.2, 0.36, 0.008, 3.2, colWhite, { groundY: 0.0 });
      mbMark.addBox(i * 0.72, 0.024, 0.0, 0.36, 0.008, 3.0, shadeColor(colWhite, 0.94), { groundY: 0.0 });
    }
    // Rear secondary lane dashes (-Z: Z = -41.5)
    for (let x = -28; x <= 28; x += 6.5) {
      mbMark.addBox(x, 0.024, -41.5, 2.6, 0.008, 0.16, colAmber, { groundY: 0.0 });
    }

    // North Block raised 0.16m sidewalk apron (X in [-29, +29], Z in [-37, -4])
    addBeveledSlab(poolCurb, 0, 0.0, -20.5, 58.0, 0.16, 33.0, 0.10, colSidewalk, { groundY: 0.0 });

    // South Block raised 0.16m sidewalk apron (X in [-29, +29], Z in [+4, +34])
    addBeveledSlab(poolCurb, 0, 0.0, 19.0, 58.0, 0.16, 30.0, 0.10, colSidewalk, { groundY: 0.0 });

    // Sidewalk scoring grid (subtle expansion joint strips for visual scale)
    const mbJoint = poolRoad.get(2000);
    for (let x = -26; x <= 26; x += 4.0) {
      mbJoint.addBox(x, 0.162, 32.0, 0.03, 0.004, 3.8, shadeColor(colAsphalt, 1.08), { groundY: 0.0 });
      mbJoint.addBox(x, 0.162, 6.0, 0.03, 0.004, 3.8, shadeColor(colAsphalt, 1.08), { groundY: 0.0 });
      mbJoint.addBox(x, 0.162, -6.0, 0.03, 0.004, 3.8, shadeColor(colAsphalt, 1.08), { groundY: 0.0 });
      mbJoint.addBox(x, 0.162, -35.0, 0.03, 0.004, 3.8, shadeColor(colAsphalt, 1.08), { groundY: 0.0 });
    }

    // Storm-drain grates & circular manhole covers on asphalt
    for (const [mx, mz] of [[-20, 35.2], [20, 35.2], [-14, 2.8], [14, -2.8], [0, -38.5]]) {
      poolIron.get(120).addCylinder(mx, 0.02, mz, 0.42, 0.42, 0.02, 16, colIron, { groundY: 0.0 });
      poolIron.get(80).addRing(mx, 0.022, mz, 0.36, 0.45, 0.015, 16, colBronze, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "c92_ramps_concrete");
    const poolTac = createPrimPool(grp, matTrim, "c92_tactile_domes");

    const addRamp = (rx, rz, yaw) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xform = (lx, ly, lz) => [rx + lx * cy + lz * sy, ly, rz - lx * sy + lz * cy];

      // Sloped concrete ramp pad descending from 0.16m to 0.02m toward +localZ
      const w = 1.6;
      const d = 1.4;
      const mbC = poolConc.get(120);
      const p0 = xform(-w * 0.5, 0.165, -d * 0.5);
      const p1 = xform(w * 0.5, 0.165, -d * 0.5);
      const p2 = xform(w * 0.5, 0.022, d * 0.5);
      const p3 = xform(-w * 0.5, 0.022, d * 0.5);
      mbC.addFlatQuad(p0, p1, p2, p3, shadeColor(colSidewalk, 0.94), { groundY: 0.0 });

      // Side curb wing cheeks
      for (const side of [-1, 1]) {
        const w0 = xform(side * w * 0.5, 0.165, -d * 0.5);
        const w1 = xform(side * (w * 0.5 + 0.35), 0.165, -d * 0.5);
        const w2 = xform(side * w * 0.5, 0.022, d * 0.5);
        mbC.addFlatQuad(w0, w1, w2, w2, shadeColor(colSidewalk, 0.88), { groundY: 0.0 });
      }

      // Yellow/amber tactile warning tile bed
      const tp = xform(0, 0.125, -0.18);
      poolTac.get(80).addBox(tp[0], tp[1], tp[2], w - 0.16, 0.035, 0.62, colTactile, { yaw, groundY: 0.0 });

      // Truncated dome grid for authentic close-up tactile relief
      const mbD = poolTac.get(1800);
      for (let ix = -2; ix <= 2; ix++) {
        for (const iz of [-0.14, 0.14]) {
          const dp = xform(ix * 0.28, 0.145, -0.18 + iz);
          mbD.addBox(dp[0], dp[1], dp[2], 0.085, 0.022, 0.085, shadeColor(colAmber, 1.04), { yaw, groundY: 0.0 });
        }
      }
    };

    // South block corners + central entrance_main crosswalk cut
    addRamp(-28.0, 33.4, 0.0);
    addRamp(28.0, 33.4, 0.0);
    addRamp(0.0, 33.4, 0.0);
    addRamp(-28.0, 4.6, Math.PI);
    addRamp(28.0, 4.6, Math.PI);
    addRamp(0.0, 4.6, Math.PI);

    // North block corners
    addRamp(-28.0, -4.6, 0.0);
    addRamp(28.0, -4.6, 0.0);
    addRamp(0.0, -4.6, 0.0);
    addRamp(-28.0, -36.4, Math.PI);
    addRamp(28.0, -36.4, Math.PI);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "c92_driveway_aprons");
    const poolIron = createPrimPool(grp, matIron, "c92_driveway_grates");

    const addDriveway = (dx, dz, yaw) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xform = (lx, ly, lz) => [dx + lx * cy + lz * sy, ly, dz - lx * sy + lz * cy];

      const mbC = poolConc.get(320);
      const w = 4.6;
      const d = 2.4;

      // Recessed sloped concrete vehicle apron
      mbC.addFlatQuad(
        xform(-w * 0.5, 0.165, -d * 0.5),
        xform(w * 0.5, 0.165, -d * 0.5),
        xform(w * 0.5, 0.024, d * 0.5),
        xform(-w * 0.5, 0.024, d * 0.5),
        shadeColor(colAsphalt, 1.32),
        { groundY: 0.0 }
      );
      // Flared curb wings
      for (const side of [-1, 1]) {
        const wingP = xform(side * (w * 0.5 + 0.35), 0.09, 0.0);
        mbC.addBox(wingP[0], wingP[1], wingP[2], 0.7, 0.14, d, shadeColor(colSidewalk, 0.85), { yaw, groundY: 0.0 });
      }
      // Concrete entry threshold strip
      const tPos = xform(0, 0.168, -d * 0.5 - 0.18);
      mbC.addBox(tPos[0], tPos[1], tPos[2], w + 0.2, 0.04, 0.42, shadeColor(colSidewalk, 0.9), { yaw, groundY: 0.0 });

      // Slotted trench drain grate at sidewalk-to-apron line
      const mbI = poolIron.get(320);
      const gPos = xform(0, 0.032, d * 0.42);
      mbI.addBox(gPos[0], gPos[1], gPos[2], w - 0.1, 0.02, 0.28, colIron, { yaw, groundY: 0.0 });
      for (let i = -6; i <= 6; i++) {
        const bPos = xform(i * 0.34, 0.044, d * 0.42);
        mbI.addBox(bPos[0], bPos[1], bPos[2], 0.06, 0.015, 0.24, colBronze, { yaw, groundY: 0.0 });
      }
    };

    // 2 driveways on South block flanks (well away from central entrance_main)
    addDriveway(-28.0, 19.0, -Math.PI * 0.5);
    addDriveway(28.0, 19.0, Math.PI * 0.5);
    // 2 driveways on North block flanks
    addDriveway(-28.0, -20.5, -Math.PI * 0.5);
    addDriveway(28.0, -20.5, Math.PI * 0.5);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside sidewalk pits!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matTrim, "c92_tree_pits");
    const poolSoil = createPrimPool(grp, matConcrete, "c92_tree_soil");
    const poolTree = createPrimPool(grp, matBotanical, "c92_jacaranda_primavera");

    const trees = [
      // South Block +Z sidewalk (Av. Naciones Unidas frontage, clear of entrance_main X in [-5, +5])
      { x: -23.5, z: 32.1, species: "jacaranda", h: 7.4, seed: 9201 },
      { x: -15.5, z: 32.1, species: "primavera", h: 6.8, seed: 9202 },
      { x: -8.5, z: 32.1, species: "ficus", h: 6.5, seed: 9203 },
      { x: 8.5, z: 32.1, species: "ficus", h: 6.6, seed: 9204 },
      { x: 15.5, z: 32.1, species: "jacaranda", h: 7.6, seed: 9205 },
      { x: 23.5, z: 32.1, species: "primavera", h: 7.0, seed: 9206 },
      // South Block -Z sidewalk (central corridor)
      { x: -22.0, z: 5.9, species: "primavera", h: 6.6, seed: 9207 },
      { x: -11.0, z: 5.9, species: "jacaranda", h: 7.1, seed: 9208 },
      { x: 11.0, z: 5.9, species: "jacaranda", h: 7.0, seed: 9209 },
      { x: 22.0, z: 5.9, species: "ficus", h: 6.4, seed: 9210 },
      // North Block +Z sidewalk (central corridor)
      { x: -22.0, z: -5.9, species: "ficus", h: 6.5, seed: 9211 },
      { x: -11.0, z: -5.9, species: "primavera", h: 6.9, seed: 9212 },
      { x: 11.0, z: -5.9, species: "primavera", h: 6.8, seed: 9213 },
      { x: 22.0, z: -5.9, species: "jacaranda", h: 7.3, seed: 9214 },
      // North Block -Z sidewalk (rear frontage)
      { x: -21.0, z: -35.1, species: "jacaranda", h: 7.2, seed: 9215 },
      { x: 0.0, z: -35.1, species: "primavera", h: 7.4, seed: 9216 },
      { x: 21.0, z: -35.1, species: "ficus", h: 6.7, seed: 9217 },
    ];

    for (const t of trees) {
      // Raised stone alcorque border rim on 0.16m sidewalk
      const mbRim = poolPit.get(160);
      const pw = 2.05;
      mbRim.addBox(t.x, 0.21, t.z - pw * 0.5, pw + 0.22, 0.12, 0.18, shadeColor(colSand, 0.88), { groundY: 0.0 });
      mbRim.addBox(t.x, 0.21, t.z + pw * 0.5, pw + 0.22, 0.12, 0.18, shadeColor(colSand, 0.88), { groundY: 0.0 });
      mbRim.addBox(t.x - pw * 0.5, 0.21, t.z, 0.18, 0.12, pw, shadeColor(colSand, 0.88), { groundY: 0.0 });
      mbRim.addBox(t.x + pw * 0.5, 0.21, t.z, 0.18, 0.12, pw, shadeColor(colSand, 0.88), { groundY: 0.0 });

      // Dark mulch/soil bed inside pit
      poolSoil.get(64).addBox(t.x, 0.175, t.z, pw - 0.12, 0.05, pw - 0.12, colSoil, { groundY: 0.0 });

      // Choose canopy color by species (zero cool-blue/cyan!)
      const foliageCol = t.species === "jacaranda"
        ? colJacaranda
        : t.species === "primavera"
          ? colPrimavera
          : colFoliage;

      poolTree.get(1600).addTreeCluster(t.x, 0.18, t.z, 1, 0.0, t.h, colTrunk, foliageCol, {
        seed: t.seed,
        planter: false,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 6,
        groundY: 0.0,
      });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // Shared pools for North & South buildings
  const northRoofs = [];
  const southRoofs = [];

  // =========================================================================
  // 5. North_Facade_Block_Stepped (2-to-5-story authentic stepped block)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matFacade, "c92_north_walls"),
      trim: createPrimPool(grp, matTrim, "c92_north_trim"),
      glass: createPrimPool(grp, matGlass, "c92_north_glass"),
      iron: createPrimPool(grp, matIron, "c92_north_iron"),
    };

    northRoofs.push(addDetailedBuilding(pools, {
      cx: -17.0, cz: -20.5, w: 16.0, d: 24.0, floors: 3, floorH: 3.3,
      wallCol: colCream, trimCol: colWhite, accentCol: colTerra, glassCol: colGlass, ironCol: colIron,
      groundOpenArcade: true,
    }));
    northRoofs.push(addDetailedBuilding(pools, {
      cx: -1.0, cz: -20.0, w: 16.0, d: 25.0, floors: 5, floorH: 3.12,
      wallCol: colWhite, trimCol: colSand, accentCol: colTerra, glassCol: colGlass, ironCol: colIron,
      groundOpenArcade: true, corniceEvery: 2,
    }));
    northRoofs.push(addDetailedBuilding(pools, {
      cx: 16.0, cz: -21.0, w: 18.0, d: 23.0, floors: 4, floorH: 3.25,
      wallCol: colSand, trimCol: colWhite, accentCol: colJade, glassCol: colGlass, ironCol: colIron,
      groundOpenArcade: false,
    }));
    // Smaller 2-story stepped corner wing
    northRoofs.push(addDetailedBuilding(pools, {
      cx: -21.5, cz: -10.5, w: 7.0, d: 5.0, floors: 2, floorH: 3.25,
      wallCol: colTerra, trimCol: colCream, accentCol: colAsphalt, glassCol: colGlass, ironCol: colIron,
    }));

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (with TRUE OPEN portal bay at X=0, Z=+30)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matFacade, "c92_south_walls"),
      trim: createPrimPool(grp, matTrim, "c92_south_trim"),
      glass: createPrimPool(grp, matGlass, "c92_south_glass"),
      iron: createPrimPool(grp, matIron, "c92_south_iron"),
    };

    southRoofs.push(addDetailedBuilding(pools, {
      cx: -17.0, cz: 19.0, w: 16.0, d: 22.0, floors: 3, floorH: 3.25,
      wallCol: colSand, trimCol: colWhite, accentCol: colTerra, glassCol: colGlass, ironCol: colIron,
      groundOpenArcade: true,
    }));
    // Central 4-story volume with TRUE OPEN 3.6m × 4.0m × 6.0m hollow entrance_main at +Z (Z=+30.0)
    southRoofs.push(addDetailedBuilding(pools, {
      cx: 0.0, cz: 19.0, w: 18.0, d: 22.0, floors: 4, floorH: 3.4,
      wallCol: colCream, trimCol: colWhite, accentCol: colTerra, glassCol: colGlass, ironCol: colIron,
      skipSouthPortalWidth: 3.6,
      groundOpenArcade: true,
    }));
    southRoofs.push(addDetailedBuilding(pools, {
      cx: 17.0, cz: 19.0, w: 16.0, d: 22.0, floors: 2, floorH: 3.4,
      wallCol: colWhite, trimCol: colSand, accentCol: colJade, glassCol: colGlass, ironCol: colIron,
      groundOpenArcade: false,
    }));

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable vestibule, marquee, jambs, amber OLED coves)
  //    Aligned to +Z facing Av. Naciones Unidas at localX=0, localZ=+30.0
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolTrim = createPrimPool(grp, matTrim, "c92_entrance_trim");
    const poolWood = createPrimPool(grp, matTerracotta, "c92_entrance_wood");
    const poolIron = createPrimPool(grp, matIron, "c92_entrance_iron");
    const poolOled = createPrimPool(grp, matWarmOled, "c92_entrance_amber_cove");

    const portalZ = 30.0;
    const w = 3.6;
    const h = 4.0;
    const depth = 6.0;

    // Walkable vestibule travertine floor slab flush with banqueta (Y = 0.16..0.18)
    poolTrim.get(64).addBox(0, 0.17, portalZ - depth * 0.5, w, 0.04, depth + 0.6, colWhite, { groundY: 0.0 });

    // Sculpted interior wood/terracotta vestibule side walls
    poolWood.get(120).addBox(-w * 0.5 + 0.06, 0.16 + h * 0.5, portalZ - depth * 0.5, 0.12, h, depth, shadeColor(colWood, 1.05), { groundY: 0.0 });
    poolWood.get(120).addBox(w * 0.5 - 0.06, 0.16 + h * 0.5, portalZ - depth * 0.5, 0.12, h, depth, shadeColor(colWood, 1.05), { groundY: 0.0 });

    // Coffered ceiling & warm amber OLED cove lighting inside hollow vestibule
    poolTrim.get(64).addBox(0, 0.16 + h - 0.08, portalZ - depth * 0.5, w, 0.16, depth, colCream, { groundY: 0.0 });
    poolOled.get(120).addBox(-w * 0.42, 0.16 + h - 0.20, portalZ - depth * 0.5, 0.12, 0.06, depth - 0.8, colAmber, { groundY: 0.0 });
    poolOled.get(120).addBox(w * 0.42, 0.16 + h - 0.20, portalZ - depth * 0.5, 0.12, 0.06, depth - 0.8, colAmber, { groundY: 0.0 });

    // Back inner lobby glazing frame & double doors inside the hollow vestibule (at Z = +24.2)
    poolIron.get(160).addBox(0, 0.16 + h * 0.5, portalZ - depth + 0.2, w - 0.24, h - 0.2, 0.12, colIron, { groundY: 0.0 });
    poolWood.get(160).addBox(-0.65, 0.16 + 1.15, portalZ - depth + 0.30, 1.15, 2.25, 0.08, colWood, { groundY: 0.0 });
    poolWood.get(160).addBox(0.65, 0.16 + 1.15, portalZ - depth + 0.30, 1.15, 2.25, 0.08, colWood, { groundY: 0.0 });
    // Brass door pulls
    poolIron.get(80).addCylinder(-0.18, 1.12, portalZ - depth + 0.38, 0.03, 0.03, 0.55, 8, colBronze, { groundY: 0.0 });
    poolIron.get(80).addCylinder(0.18, 1.12, portalZ - depth + 0.38, 0.03, 0.03, 0.55, 8, colBronze, { groundY: 0.0 });

    // Sculpted exterior portal jambs & keystone lintel framing the open doorway
    for (const side of [-1, 1]) {
      poolTrim.get(120).addBox(side * (w * 0.5 + 0.24), 0.16 + h * 0.5, portalZ + 0.16, 0.48, h, 0.48, colWhite, { groundY: 0.0 });
      poolTrim.get(80).addBox(side * (w * 0.5 + 0.24), 0.46, portalZ + 0.20, 0.58, 0.60, 0.58, shadeColor(colSand, 0.9), { groundY: 0.0 });
      // Warm amber wall sconce flanking doorway
      poolOled.get(64).addSphere(side * (w * 0.5 + 0.62), 2.35, portalZ + 0.22, 0.12, 0.20, 0.12, 6, 8, colAmber, { groundY: 0.0 });
      poolIron.get(64).addBox(side * (w * 0.5 + 0.62), 2.35, portalZ + 0.10, 0.16, 0.46, 0.12, colIron, { groundY: 0.0 });
    }

    // Cantilevered steel & warm-wood entrance canopy / marquee extending to Z = +32.0
    poolIron.get(120).addBox(0, 0.16 + h + 0.18, portalZ + 1.05, w + 1.8, 0.22, 2.2, colIron, { groundY: 0.0 });
    poolWood.get(80).addBox(0, 0.16 + h + 0.04, portalZ + 1.05, w + 1.5, 0.08, 1.95, colWood, { groundY: 0.0 });
    poolOled.get(64).addBox(0, 0.16 + h + 0.18, portalZ + 2.16, w + 1.2, 0.08, 0.06, colAmber, { groundY: 0.0 });

    // Flanking cast-iron entrance bollards
    for (const side of [-1, 1]) {
      const bx = side * (w * 0.5 + 0.85);
      poolIron.get(80).addCylinder(bx, 0.16, portalZ + 2.2, 0.10, 0.08, 0.92, 10, colIron, { groundY: 0.0 });
      poolOled.get(64).addCylinder(bx, 0.98, portalZ + 2.2, 0.085, 0.085, 0.06, 10, colAmber, { groundY: 0.0 });
    }

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (parapets, tile accents, skylights, solar, HVAC, tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolWhite = createPrimPool(grp, matTrim, "c92_azoteas_white");
    const poolTerra = createPrimPool(grp, matTerracotta, "c92_azoteas_terracotta");
    const poolGlass = createPrimPool(grp, matGlass, "c92_azoteas_skylights");
    const poolIron = createPrimPool(grp, matIron, "c92_azoteas_hvac_solar");

    const allRoofs = [...northRoofs, ...southRoofs];
    allRoofs.forEach((r, idx) => {
      const { cx, cz, w, d, roofY } = r;
      const pH = 0.95;
      const pT = 0.34;
      const mbW = poolWhite.get(280);

      // White elastomeric waterproof deck
      mbW.addBox(cx, roofY + 0.08, cz, w - 0.1, 0.16, d - 0.1, colWhite, { groundY: 0.0 });

      // 4 perimeter parapet walls + terracotta coping cap
      mbW.addBox(cx, roofY + pH * 0.5, cz + d * 0.5 - pT * 0.5, w, pH, pT, colCream, { groundY: 0.0 });
      mbW.addBox(cx, roofY + pH * 0.5, cz - d * 0.5 + pT * 0.5, w, pH, pT, colCream, { groundY: 0.0 });
      mbW.addBox(cx + w * 0.5 - pT * 0.5, roofY + pH * 0.5, cz, pT, pH, d, colCream, { groundY: 0.0 });
      mbW.addBox(cx - w * 0.5 + pT * 0.5, roofY + pH * 0.5, cz, pT, pH, d, colCream, { groundY: 0.0 });

      const mbT = poolTerra.get(280);
      mbT.addBox(cx, roofY + pH + 0.05, cz + d * 0.5 - pT * 0.5, w + 0.12, 0.10, pT + 0.12, colTerra, { groundY: 0.0 });
      mbT.addBox(cx, roofY + pH + 0.05, cz - d * 0.5 + pT * 0.5, w + 0.12, 0.10, pT + 0.12, colTerra, { groundY: 0.0 });
      mbT.addBox(cx + w * 0.5 - pT * 0.5, roofY + pH + 0.05, cz, pT + 0.12, 0.10, d + 0.12, colTerra, { groundY: 0.0 });
      mbT.addBox(cx - w * 0.5 + pT * 0.5, roofY + pH + 0.05, cz, pT + 0.12, 0.10, d + 0.12, colTerra, { groundY: 0.0 });

      // Pitched terracotta barrel-tile accent pavilion on larger roofs
      if (w >= 14 && d >= 18) {
        poolTerra.get(1800).addPitchedTileRoof(cx, roofY + 0.16, cz - d * 0.24, Math.min(8.5, w * 0.52), 1.15, Math.min(6.2, d * 0.28), colTerra, {
          tilePitch: 0.90,
          maxCourses: 8,
          ridgeAlong: "x",
          groundY: 0.0,
        });
      }

      // Skylight curb + glass pyramid/panel
      if (w >= 10) {
        const sx = cx + (idx % 2 === 0 ? -w * 0.2 : w * 0.2);
        const sz = cz + d * 0.18;
        mbW.addBox(sx, roofY + 0.36, sz, 3.2, 0.42, 2.2, colCream, { groundY: 0.0 });
        poolGlass.get(80).addBox(sx, roofY + 0.60, sz, 2.9, 0.08, 1.9, colGlass, { groundY: 0.0 });
      }

      // Elevated tinacos (water tanks) on masonry pedestals
      if (w >= 12) {
        for (const txOff of [-1.2, 0.0]) {
          const tx = cx + w * 0.26 + txOff;
          const tz = cz - d * 0.02;
          mbW.addBox(tx, roofY + 0.56, tz, 0.95, 0.80, 0.95, shadeColor(colSand, 0.9), { groundY: 0.0 });
          poolIron.get(120).addCylinder(tx, roofY + 0.96, tz, 0.46, 0.44, 1.05, 10, colAsphalt, { groundY: 0.0 });
          poolIron.get(64).addCylinder(tx, roofY + 2.01, tz, 0.44, 0.14, 0.18, 10, shadeColor(colAsphalt, 0.85), { groundY: 0.0 });
        }
      }

      // Solar water heater bank (warm-dark flat collector + steel frame + tank)
      if (w >= 14) {
        const hx = cx - w * 0.22;
        const hz = cz + d * 0.02;
        poolIron.get(160).addBox(hx, roofY + 0.68, hz, 2.8, 0.12, 1.5, colIron, { groundY: 0.0 });
        poolGlass.get(64).addBox(hx, roofY + 0.78, hz, 2.6, 0.06, 1.35, colGlass, { groundY: 0.0 });
        poolIron.get(96).addCylinder(hx - 1.2, roofY + 0.16, hz, 0.05, 0.05, 0.56, 6, colBronze, { groundY: 0.0 });
        poolIron.get(96).addCylinder(hx + 1.2, roofY + 0.16, hz, 0.05, 0.05, 0.56, 6, colBronze, { groundY: 0.0 });
      }

      // Louvered screened HVAC unit (kept safely within <=18m height!)
      if (roofY < 16.0 && w >= 12) {
        const vx = cx - w * 0.26;
        const vz = cz - d * 0.30;
        poolIron.get(160).addBox(vx, roofY + 0.72, vz, 2.4, 1.12, 1.6, colAsphalt, { groundY: 0.0 });
        poolWhite.get(120).addBox(vx, roofY + 0.72, vz + 0.84, 2.6, 1.16, 0.08, shadeColor(colSand, 0.85), { groundY: 0.0 });
      }

      // Rooftop stairwell penthouse (cubo de escalera) on 3-story and 4-story blocks
      if (roofY <= 14.0 && w >= 16) {
        const px = cx + w * 0.12;
        const pz = cz - d * 0.34;
        mbW.addBox(px, roofY + 1.25, pz, 3.2, 2.2, 3.0, colCream, { groundY: 0.0 });
        mbT.addBox(px, roofY + 2.40, pz, 3.5, 0.14, 3.3, colTerra, { groundY: 0.0 });
      }
    });

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "c92_street_iron");
    const poolWood = createPrimPool(grp, matTerracotta, "c92_benches_wood");
    const poolSign = createPrimPool(grp, matTrim, "c92_signage_panels");
    const poolOled = createPrimPool(grp, matWarmOled, "c92_streetlamps_oled");

    const addLamp = (lx, lz, yaw = 0) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xform = (px, py, pz) => [lx + px * cy + pz * sy, py, lz - px * sy + pz * cy];

      const mbI = poolIron.get(220);
      mbI.addCylinder(lx, 0.16, lz, 0.14, 0.11, 0.85, 8, colIron, { groundY: 0.0 });
      mbI.addCylinder(lx, 1.01, lz, 0.085, 0.055, 5.1, 8, colIron, { groundY: 0.0 });
      // Curved bracket arm
      mbI.addTube([
        xform(0, 5.85, 0),
        xform(0, 6.25, 0.45),
        xform(0, 6.32, 1.15),
      ], 0.042, 6, colIron, { groundY: 0.0 });
      // Luminaire hood
      const hp = xform(0, 6.28, 1.25);
      mbI.addBox(hp[0], hp[1], hp[2], 0.34, 0.08, 0.56, colIron, { yaw, groundY: 0.0 });
      // Warm amber OLED diffuser
      const op = xform(0, 6.21, 1.25);
      poolOled.get(64).addBox(op[0], op[1], op[2], 0.28, 0.04, 0.46, colAmber, { yaw, groundY: 0.0 });
    };

    // Streetlamps along Av. Naciones Unidas (+Z sidewalk)
    for (const x of [-26.0, -12.0, 12.0, 26.0]) {
      addLamp(x, 33.2, 0.0);
    }
    // Streetlamps along central corridor
    for (const x of [-20.0, 0.0, 20.0]) {
      addLamp(x, 4.8, Math.PI);
      addLamp(x, -4.8, 0.0);
    }
    // Rear streetlamps
    for (const x of [-22.0, 0.0, 22.0]) {
      addLamp(x, -36.2, Math.PI);
    }

    // Sidewalk bollards along +Z Av. Naciones Unidas curb
    for (const x of [-24, -18, -10, -6, 6, 10, 18, 24]) {
      poolIron.get(80).addCylinder(x, 0.16, 33.55, 0.085, 0.072, 0.86, 10, colIron, { groundY: 0.0 });
      poolOled.get(48).addCylinder(x, 0.94, 33.55, 0.075, 0.075, 0.045, 10, colAmber, { groundY: 0.0 });
    }

    // Timber-and-iron public benches on sidewalks
    for (const [bx, bz, yaw] of [[-12.0, 31.2, 0], [12.0, 31.2, 0], [-15.0, 6.8, Math.PI], [15.0, -6.8, 0]]) {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xform = (px, py, pz) => [bx + px * cy + pz * sy, py, bz - px * sy + pz * cy];
      poolWood.get(120).addBox(...xform(0, 0.62, 0), 1.85, 0.08, 0.52, colWood, { yaw, groundY: 0.0 });
      poolWood.get(120).addBox(...xform(0, 0.92, -0.22), 1.85, 0.34, 0.07, colWood, { yaw, groundY: 0.0 });
      poolIron.get(96).addBox(...xform(-0.78, 0.40, 0), 0.10, 0.48, 0.48, colIron, { yaw, groundY: 0.0 });
      poolIron.get(96).addBox(...xform(0.78, 0.40, 0), 0.10, 0.48, 0.48, colIron, { yaw, groundY: 0.0 });
    }

    // Street name blade signage posts ("Av. Naciones Unidas")
    for (const sx of [-27.6, 27.6]) {
      poolIron.get(80).addCylinder(sx, 0.16, 33.1, 0.055, 0.05, 3.1, 8, colIron, { groundY: 0.0 });
      poolSign.get(64).addBox(sx + (sx < 0 ? 0.55 : -0.55), 3.05, 33.1, 1.15, 0.28, 0.06, colJade, { groundY: 0.0 });
      poolSign.get(64).addBox(sx, 2.75, 33.1 + 0.42, 0.06, 0.26, 0.92, colAmber, { groundY: 0.0 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // Hierarchy & Root Assembly
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partOrder = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    "entrance_main",
  ];
  const uniqueParts = [...new Set(partOrder)];
  const childNodeIndices = uniqueParts.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing node for required part: ${name}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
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
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...uniqueParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 30,
        widthM: 3.6,
        heightM: 4.0,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[${entry.id}] Built ${entry.glbFile} -> ${stats.triangles} tris, ${stats.kb} KB, nodes=${stats.nodes}, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildC92();
