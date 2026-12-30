#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C84
 * Parque Metropolitano Paseo Perimetral Oriente (Av. Sebastian Bach, Zapopan)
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
const SHARD_ID = "C84";
const BUILDER_NAME = "build_C84.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Sebastian Bach";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const arr = Array.isArray(raw) ? raw : raw.shards ?? [];
  const entry = arr.find((s) => s.id === id);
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

function buildC84() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C84_Parque_Metropolitano_Paseo_Perimetral_Oriente");

  // Warm Zero-Blue PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Avenida_Bach", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.89,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matMasonry = scene.addMaterial("Fachadas_Parque_Metropolitano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Parapetos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Postes_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Recedido", {
    baseColorFactor: [0.36, 0.30, 0.22, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Parque_Metropolitano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.85, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + complementary warm Guadalajara tones (zero blue/cyan)
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colTerraDark = hexToLinear("#944E2D");
  const colWhite = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#33302D");
  const colAsphaltLight = hexToLinear("#423E3A");
  const colSidewalk = hexToLinear("#DCD4C6");
  const colSidewalkTile = hexToLinear("#CFC5B4");
  const colCurb = hexToLinear("#BEB3A1");
  const colTactile = hexToLinear("#E6A82E");
  const colTactileTrim = hexToLinear("#C48A1E");
  const colIronDark = hexToLinear("#2E2C29");
  const colBronze = hexToLinear("#8F6B43");
  const colWood = hexToLinear("#7A4E2D");
  const colWoodLight = hexToLinear("#9E6B42");
  const colSoil = hexToLinear("#4C3A2C");
  const colTrunk = hexToLinear("#5C4332");
  const colFoliage = hexToLinear("#3A7A52");
  const colFoliageLight = hexToLinear("#518B5B");
  const colPrimavera = hexToLinear("#E5A932");
  const colTabachin = hexToLinear("#D6632E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colGlassTint = hexToLinear("#5E4C38");
  const colSolar = hexToLinear("#3E3832");
  const colTinaco = hexToLinear("#3B3835");

  // Layout constants (68m X: -34..+34, 92m Z: -46..+46)
  // South Block faces Av. Sebastian Bach on +Z
  const HALF_X = 34.0;
  const HALF_Z = 46.0;
  const CURB_H = 0.16;
  const SOUTH_BLOCK_Z0 = 4.0;
  const SOUTH_BLOCK_Z1 = 33.0;
  const NORTH_BLOCK_Z0 = -36.0;
  const NORTH_BLOCK_Z1 = -4.0;
  const BLOCK_X = 28.0; // sidewalks span X in [-28, +28]

  // Building footprints
  const SOUTH_FACADE_Z = 27.5; // +Z main facade strictly aligned here
  const SOUTH_BACK_Z = 10.5;
  const NORTH_FACADE_Z = -10.5; // faces central paseo
  const NORTH_BACK_Z = -30.5;

  // entrance_main specs (strictly hollow walkable portal)
  const ENT_W = 4.0;
  const ENT_H = 4.0; // Y from 0.16 to 4.16
  const ENT_DEPTH = 6.2; // Z from 27.50 inward to 21.30

  const nodeMap = new Map();

  // Helper: add recessed window bay along Z-facing facade
  function addWindowBay(pMason, pGlass, pIron, cx, yBottom, zFace, zDir, w, h, hasBalcony = false, frameCol = colSand) {
    const depth = 0.24;
    const zIn = zFace - zDir * depth * 0.5;
    // Recessed pane
    pGlass.get(32).addBox(cx, yBottom + h * 0.5, zIn - zDir * 0.04, w - 0.18, h - 0.18, 0.05, colGlassTint, { uvScale: 0.5 });
    // Outer frame members (sill, lintel, left/right jambs)
    const m = pMason.get(180);
    m.addBox(cx, yBottom - 0.05, zFace + zDir * 0.06, w + 0.18, 0.12, 0.30, shadeColor(frameCol, 1.04));
    m.addBox(cx, yBottom + h + 0.08, zFace + zDir * 0.04, w + 0.16, 0.16, 0.26, shadeColor(frameCol, 1.02));
    m.addBox(cx - w * 0.5 + 0.06, yBottom + h * 0.5, zFace - zDir * 0.06, 0.12, h, 0.22, frameCol);
    m.addBox(cx + w * 0.5 - 0.06, yBottom + h * 0.5, zFace - zDir * 0.06, 0.12, h, 0.22, frameCol);
    // Center mullion & transom
    const ir = pIron.get(140);
    ir.addBox(cx, yBottom + h * 0.5, zFace - zDir * 0.07, 0.05, h - 0.12, 0.07, colIronDark);
    ir.addBox(cx, yBottom + h * 0.62, zFace - zDir * 0.07, w - 0.14, 0.05, 0.07, colIronDark);

    if (hasBalcony) {
      const balD = 0.68;
      const balZ = zFace + zDir * (balD * 0.5);
      // Balcony slab
      m.addBox(cx, yBottom - 0.06, balZ, w + 0.42, 0.14, balD, shadeColor(frameCol, 0.96));
      // Corbels
      m.addBox(cx - w * 0.38, yBottom - 0.24, zFace + zDir * 0.22, 0.16, 0.24, 0.44, shadeColor(frameCol, 0.88));
      m.addBox(cx + w * 0.38, yBottom - 0.24, zFace + zDir * 0.22, 0.16, 0.24, 0.44, shadeColor(frameCol, 0.88));
      // Wrought-iron rail
      const railH = 0.95;
      const railZ = zFace + zDir * (balD - 0.06);
      const irb = pIron.get(360);
      irb.addBox(cx, yBottom + railH, railZ, w + 0.34, 0.05, 0.05, colIronDark);
      irb.addBox(cx, yBottom + 0.12, railZ, w + 0.34, 0.04, 0.04, colIronDark);
      irb.addBox(cx - w * 0.5 - 0.15, yBottom + railH, zFace + zDir * (balD * 0.5), 0.05, 0.05, balD, colIronDark);
      irb.addBox(cx + w * 0.5 + 0.15, yBottom + railH, zFace + zDir * (balD * 0.5), 0.05, 0.05, balD, colIronDark);
      const nBars = Math.max(4, Math.floor((w + 0.24) / 0.18));
      for (let i = 0; i <= nBars; i++) {
        const bx = cx - (w + 0.28) * 0.5 + (i / nBars) * (w + 0.28);
        irb.addBox(bx, yBottom + railH * 0.5 + 0.03, railZ, 0.028, railH - 0.06, 0.028, colIronDark);
      }
      for (let j = 1; j <= 3; j++) {
        const sz = zFace + zDir * ((j / 4) * (balD - 0.06));
        irb.addBox(cx - w * 0.5 - 0.15, yBottom + railH * 0.5 + 0.03, sz, 0.028, railH - 0.06, 0.028, colIronDark);
        irb.addBox(cx + w * 0.5 + 0.15, yBottom + railH * 0.5 + 0.03, sz, 0.028, railH - 0.06, 0.028, colIronDark);
      }
    }
  }

  // Helper: add recessed window bay along X-facing facade
  function addSideWindowBay(pMason, pGlass, pIron, xFace, xDir, yBottom, cz, w, h, frameCol = colSand) {
    const depth = 0.22;
    const xIn = xFace - xDir * depth * 0.5;
    pGlass.get(32).addBox(xIn - xDir * 0.04, yBottom + h * 0.5, cz, 0.05, h - 0.18, w - 0.18, colGlassTint, { uvScale: 0.5 });
    const m = pMason.get(160);
    m.addBox(xFace + xDir * 0.05, yBottom - 0.05, cz, 0.28, 0.12, w + 0.18, shadeColor(frameCol, 1.04));
    m.addBox(xFace + xDir * 0.04, yBottom + h + 0.08, cz, 0.24, 0.16, w + 0.16, shadeColor(frameCol, 1.02));
    m.addBox(xFace - xDir * 0.05, yBottom + h * 0.5, cz - w * 0.5 + 0.06, 0.20, h, 0.12, frameCol);
    m.addBox(xFace - xDir * 0.05, yBottom + h * 0.5, cz + w * 0.5 - 0.06, 0.20, h, 0.12, frameCol);
    const ir = pIron.get(100);
    ir.addBox(xFace - xDir * 0.06, yBottom + h * 0.5, cz, 0.06, h - 0.12, 0.05, colIronDark);
    ir.addBox(xFace - xDir * 0.06, yBottom + h * 0.62, cz, 0.06, 0.05, w - 0.14, colIronDark);
  }

  // Helper: beveled curb segment along X
  function addBeveledCurbX(pool, x0, x1, zOuter, zSign, h = CURB_H) {
    const mb = pool.get(48);
    const bevel = 0.06;
    const width = 0.24;
    const zBack = zOuter - zSign * width;
    const zTopEdge = zOuter - zSign * bevel;
    const len = Math.abs(x1 - x0);
    const cx = (x0 + x1) * 0.5;
    // Vertical lower curb lip + beveled upper chamfer
    const p00 = [x0, 0.0, zOuter];
    const p10 = [x1, 0.0, zOuter];
    const p11 = [x1, h - bevel, zOuter];
    const p01 = [x0, h - bevel, zOuter];
    const p12 = [x1, h, zTopEdge];
    const p02 = [x0, h, zTopEdge];
    const p13 = [x1, h, zBack];
    const p03 = [x0, h, zBack];
    if (zSign > 0) {
      mb.addFlatQuad(p00, p10, p11, p01, colCurb);
      mb.addFlatQuad(p01, p11, p12, p02, shadeColor(colCurb, 1.05));
      mb.addFlatQuad(p02, p12, p13, p03, colSidewalk);
    } else {
      mb.addFlatQuad(p10, p00, p01, p11, colCurb);
      mb.addFlatQuad(p11, p01, p02, p12, shadeColor(colCurb, 1.05));
      mb.addFlatQuad(p12, p02, p03, p13, colSidewalk);
    }
    // Expansion joint ticks along long curbs
    const nTicks = Math.max(1, Math.floor(len / 3.0));
    for (let i = 1; i < nTicks; i++) {
      const tx = x0 + (i / nTicks) * (x1 - x0);
      mb.addBox(tx, h + 0.002, zOuter - zSign * (width * 0.55), 0.025, 0.006, width * 0.72, colAsphaltLight);
    }
    void cx;
  }

  // Helper: beveled curb segment along Z
  function addBeveledCurbZ(pool, z0, z1, xOuter, xSign, h = CURB_H) {
    const mb = pool.get(48);
    const bevel = 0.06;
    const width = 0.24;
    const xBack = xOuter - xSign * width;
    const xTopEdge = xOuter - xSign * bevel;
    const p00 = [xOuter, 0.0, z0];
    const p10 = [xOuter, 0.0, z1];
    const p11 = [xOuter, h - bevel, z1];
    const p01 = [xOuter, h - bevel, z0];
    const p12 = [xTopEdge, h, z1];
    const p02 = [xTopEdge, h, z0];
    const p13 = [xBack, h, z1];
    const p03 = [xBack, h, z0];
    if (xSign < 0) {
      mb.addFlatQuad(p00, p10, p11, p01, colCurb);
      mb.addFlatQuad(p01, p11, p12, p02, shadeColor(colCurb, 1.05));
      mb.addFlatQuad(p02, p12, p13, p03, colSidewalk);
    } else {
      mb.addFlatQuad(p10, p00, p01, p11, colCurb);
      mb.addFlatQuad(p11, p01, p02, p12, shadeColor(colCurb, 1.05));
      mb.addFlatQuad(p12, p02, p03, p13, colSidewalk);
    }
  }

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes Y=0.000m roadway datum)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const pRoad = createPrimPool(grp, matAsphalt, "road_asphalt");
    const pWalk = createPrimPool(grp, matConcrete, "banqueta_016m");
    const pMark = createPrimPool(grp, matConcrete, "road_markings");
    const pPark = createPrimPool(grp, matBotanical, "paseo_jade_strip");
    const pIron = createPrimPool(grp, matIron, "drain_grates");

    // Base datum plate anchored strictly at Y = 0.0000m
    pRoad.get(32).addBox(0, 0.008, 0, HALF_X * 2, 0.016, HALF_Z * 2, colAsphalt, { groundY: 0.0, uvScale: 0.15 });

    // Subtle crowned asphalt lanes along Av. Sebastian Bach (+Z: 33..46)
    const nSeg = 14;
    for (let i = 0; i < nSeg; i++) {
      const zA = 33.0 + (i / nSeg) * 13.0;
      const zB = 33.0 + ((i + 1) / nSeg) * 13.0;
      const cA = 0.025 * Math.sin(((zA - 33.0) / 13.0) * Math.PI);
      const cB = 0.025 * Math.sin(((zB - 33.0) / 13.0) * Math.PI);
      pRoad.get(8).addFlatQuad(
        [-HALF_X, 0.018 + cA, zA],
        [HALF_X, 0.018 + cA, zA],
        [HALF_X, 0.018 + cB, zB],
        [-HALF_X, 0.018 + cB, zB],
        shadeColor(colAsphaltLight, 0.92 + 0.08 * Math.sin((i / nSeg) * Math.PI)),
        { uvScale: 0.25 }
      );
    }

    // Bike lane jade strip along south curb edge of Av. Sebastian Bach (Z: 33.4..35.0)
    pPark.get(32).addBox(0, 0.024, 34.2, HALF_X * 2 - 2.0, 0.010, 1.5, shadeColor(colJade, 0.85), { uvScale: 0.5 });

    // Dashed centerline & crosswalk stripes on Av. Sebastian Bach
    for (let x = -30; x <= 30; x += 6) {
      pMark.get(24).addBox(x, 0.038, 39.8, 2.8, 0.008, 0.18, colWhite);
    }
    // Crosswalks at X = -29.5, X = 0 (aligned to entrance_main), X = +29.5
    for (const cx of [-30.0, 0.0, 30.0]) {
      const cw = cx === 0.0 ? 3.8 : 2.6;
      for (let z = 35.6; z <= 44.2; z += 1.15) {
        pMark.get(24).addBox(cx, 0.038, z, cw, 0.008, 0.52, colWhite);
      }
    }
    // North perimeter lane markings (Z = -41.0)
    for (let x = -28; x <= 28; x += 6) {
      pMark.get(24).addBox(x, 0.026, -41.0, 2.4, 0.008, 0.16, colWhite);
    }

    // Continuous 0.16m raised Concrete Banquetas (South Block + North Block + Central Paseo)
    pWalk.get(64).addBox(0, CURB_H * 0.5, (SOUTH_BLOCK_Z0 + SOUTH_BLOCK_Z1) * 0.5, BLOCK_X * 2, CURB_H, SOUTH_BLOCK_Z1 - SOUTH_BLOCK_Z0, colSidewalk, { uvScale: 0.4 });
    pWalk.get(64).addBox(0, CURB_H * 0.5, (NORTH_BLOCK_Z0 + NORTH_BLOCK_Z1) * 0.5, BLOCK_X * 2, CURB_H, NORTH_BLOCK_Z1 - NORTH_BLOCK_Z0, colSidewalk, { uvScale: 0.4 });

    // Central raised Paseo Metropolitano pedestrian spine (Z in [-4, +4], X in [-28, +28])
    pWalk.get(64).addBox(0, (CURB_H - 0.01) * 0.5, 0, BLOCK_X * 2, CURB_H - 0.01, 8.0, shadeColor(colSidewalkTile, 1.03), { uvScale: 0.5 });
    // Decorative herringbone / banding strips across central paseo
    for (let x = -26; x <= 26; x += 4.0) {
      pWalk.get(24).addBox(x, CURB_H + 0.003, 0, 0.35, 0.008, 7.6, colSand);
    }
    // Decorative entry plaza paver grid directly in front of entrance_main (X in [-6, +6], Z in [27.5, 32.8])
    for (let px = -5.5; px <= 5.5; px += 1.1) {
      for (let pz = 28.0; pz <= 32.4; pz += 1.1) {
        const tone = ((Math.round(px) + Math.round(pz)) % 2 === 0) ? 1.06 : 0.94;
        pWalk.get(24).addBox(px, CURB_H + 0.004, pz, 1.02, 0.010, 1.02, shadeColor(colSand, tone));
      }
    }

    // Scored sidewalk paving grid lines along Av. Sebastian Bach banqueta
    for (let x = -27; x <= 27; x += 2.0) {
      pWalk.get(24).addBox(x, CURB_H + 0.002, 30.2, 0.03, 0.006, 5.2, colCurb);
    }

    // Beveled perimeter curbs along all outer edges
    addBeveledCurbX(pWalk, -BLOCK_X, -2.6, SOUTH_BLOCK_Z1, 1);
    addBeveledCurbX(pWalk, 2.6, BLOCK_X, SOUTH_BLOCK_Z1, 1);
    addBeveledCurbX(pWalk, -BLOCK_X, BLOCK_X, NORTH_BLOCK_Z0, -1);
    addBeveledCurbZ(pWalk, NORTH_BLOCK_Z0 + 2.2, SOUTH_BLOCK_Z1 - 2.2, -BLOCK_X, -1);
    addBeveledCurbZ(pWalk, NORTH_BLOCK_Z0 + 2.2, SOUTH_BLOCK_Z1 - 2.2, BLOCK_X, 1);

    // Curbside cast-iron storm drain grates
    for (const gx of [-19.5, -9.5, 9.5, 19.5]) {
      const gr = pIron.get(160);
      gr.addBox(gx, 0.022, 33.42, 0.95, 0.018, 0.42, colIronDark);
      for (let s = -0.36; s <= 0.36; s += 0.12) {
        gr.addBox(gx + s, 0.032, 33.42, 0.03, 0.010, 0.36, colCharcoal);
      }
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
    const pRamp = createPrimPool(grp, matConcrete, "ramp_concrete");
    const pTactile = createPrimPool(grp, matConcrete, "ramp_tactile_yellow");

    function addTactileRamp(cx, cz, width, depth, dirZ, dirX) {
      const rm = pRamp.get(96);
      const tm = pTactile.get(400);
      const hTop = CURB_H + 0.002;
      const hBot = 0.020;

      if (Math.abs(dirZ) > 0.5) {
        const zTop = cz - dirZ * depth * 0.5;
        const zBot = cz + dirZ * depth * 0.5;
        // Main sloped ramp surface
        const p0 = [cx - width * 0.5, hBot, zBot];
        const p1 = [cx + width * 0.5, hBot, zBot];
        const p2 = [cx + width * 0.5, hTop, zTop];
        const p3 = [cx - width * 0.5, hTop, zTop];
        if (dirZ > 0) rm.addFlatQuad(p0, p1, p2, p3, shadeColor(colSidewalk, 0.96));
        else rm.addFlatQuad(p1, p0, p3, p2, shadeColor(colSidewalk, 0.96));

        // Flared side wings
        const fw = 0.55;
        rm.addFlatQuad(
          [cx - width * 0.5 - fw, hTop, zBot],
          [cx - width * 0.5, hBot, zBot],
          [cx - width * 0.5, hTop, zTop],
          [cx - width * 0.5, hTop, zTop],
          shadeColor(colCurb, 0.94)
        );
        rm.addFlatQuad(
          [cx + width * 0.5, hBot, zBot],
          [cx + width * 0.5 + fw, hTop, zBot],
          [cx + width * 0.5, hTop, zTop],
          [cx + width * 0.5, hTop, zTop],
          shadeColor(colCurb, 0.94)
        );

        // Tactile warning mat + blister domes
        const tz = zBot - dirZ * 0.36;
        const ty = hBot + (hTop - hBot) * (0.36 / depth) + 0.008;
        tm.addBox(cx, ty, tz, width - 0.12, 0.016, 0.62, colTactile);
        const nx = Math.max(6, Math.floor((width - 0.28) / 0.18));
        for (let ix = 0; ix < nx; ix++) {
          for (let iz = 0; iz < 3; iz++) {
            const dx = cx - (width - 0.32) * 0.5 + (ix / (nx - 1)) * (width - 0.32);
            const dz = tz + (iz - 1) * 0.16;
            tm.addCylinder(dx, ty + 0.008, dz, 0.032, 0.020, 0.016, 6, colTactileTrim);
          }
        }
      } else {
        const xTop = cx - dirX * depth * 0.5;
        const xBot = cx + dirX * depth * 0.5;
        const p0 = [xBot, hBot, cz - width * 0.5];
        const p1 = [xBot, hBot, cz + width * 0.5];
        const p2 = [xTop, hTop, cz + width * 0.5];
        const p3 = [xTop, hTop, cz - width * 0.5];
        if (dirX < 0) rm.addFlatQuad(p0, p1, p2, p3, shadeColor(colSidewalk, 0.96));
        else rm.addFlatQuad(p1, p0, p3, p2, shadeColor(colSidewalk, 0.96));

        const tx = xBot - dirX * 0.36;
        const ty = hBot + (hTop - hBot) * (0.36 / depth) + 0.008;
        tm.addBox(tx, ty, cz, 0.62, 0.016, width - 0.12, colTactile);
        const nz = Math.max(6, Math.floor((width - 0.28) / 0.18));
        for (let iz = 0; iz < nz; iz++) {
          for (let ix = 0; ix < 3; ix++) {
            const dz = cz - (width - 0.32) * 0.5 + (iz / (nz - 1)) * (width - 0.32);
            const dx = tx + (ix - 1) * 0.16;
            tm.addCylinder(dx, ty + 0.008, dz, 0.032, 0.020, 0.016, 6, colTactileTrim);
          }
        }
      }
    }

    // Center crosswalk ramp directly aligned with entrance_main on Av. Sebastian Bach
    addTactileRamp(0.0, 32.35, 3.4, 1.35, 1, 0);
    // 4 outer corners (dual-direction ADA ramps)
    addTactileRamp(-26.0, 32.35, 2.2, 1.30, 1, 0);
    addTactileRamp(26.0, 32.35, 2.2, 1.30, 1, 0);
    addTactileRamp(-27.35, 30.8, 2.0, 1.30, 0, -1);
    addTactileRamp(27.35, 30.8, 2.0, 1.30, 0, 1);

    addTactileRamp(-26.0, -35.35, 2.2, 1.30, -1, 0);
    addTactileRamp(26.0, -35.35, 2.2, 1.30, -1, 0);
    addTactileRamp(-27.35, -33.8, 2.0, 1.30, 0, -1);
    addTactileRamp(27.35, -33.8, 2.0, 1.30, 0, 1);

    // Central paseo flank crossings
    addTactileRamp(-27.35, 0.0, 3.0, 1.30, 0, -1);
    addTactileRamp(27.35, 0.0, 3.0, 1.30, 0, 1);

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
    const pConc = createPrimPool(grp, matConcrete, "driveway_aprons");
    const pIron = createPrimPool(grp, matIron, "driveway_bollards");

    function addDrivewayApron(cx, cz, width, depth, axis, dirSign) {
      const m = pConc.get(160);
      const ir = pIron.get(120);
      const hHi = CURB_H + 0.004;
      const hLo = 0.026;
      if (axis === "z") {
        // Side cheeks flanking recessed throat
        m.addBox(cx - width * 0.5 - 0.18, CURB_H * 0.5 + 0.01, cz, 0.36, CURB_H + 0.02, depth, colCurb);
        m.addBox(cx + width * 0.5 + 0.18, CURB_H * 0.5 + 0.01, cz, 0.36, CURB_H + 0.02, depth, colCurb);
        // Sloped traction apron
        const zOut = cz + dirSign * depth * 0.5;
        const zIn = cz - dirSign * depth * 0.5;
        const q0 = [cx - width * 0.5, hLo, zOut];
        const q1 = [cx + width * 0.5, hLo, zOut];
        const q2 = [cx + width * 0.5, hHi, zIn];
        const q3 = [cx - width * 0.5, hHi, zIn];
        if (dirSign > 0) m.addFlatQuad(q0, q1, q2, q3, shadeColor(colSidewalkTile, 0.88));
        else m.addFlatQuad(q1, q0, q3, q2, shadeColor(colSidewalkTile, 0.88));
        // Ribbed anti-slip grooves
        const nRibs = 6;
        for (let r = 1; r <= nRibs; r++) {
          const t = r / (nRibs + 1);
          const rz = zOut + (zIn - zOut) * t;
          const ry = hLo + (hHi - hLo) * t + 0.005;
          m.addBox(cx, ry, rz, width - 0.24, 0.012, 0.08, colCharcoal);
        }
        // Guard bollards
        for (const bx of [cx - width * 0.5 - 0.22, cx + width * 0.5 + 0.22]) {
          ir.addCylinder(bx, CURB_H, zOut - dirSign * 0.35, 0.085, 0.075, 0.78, 10, colIronDark);
          ir.addSphere(bx, CURB_H + 0.80, zOut - dirSign * 0.35, 0.085, 0.06, 0.085, 6, 10, colBronze);
        }
      } else {
        m.addBox(cx, CURB_H * 0.5 + 0.01, cz - width * 0.5 - 0.18, depth, CURB_H + 0.02, 0.36, colCurb);
        m.addBox(cx, CURB_H * 0.5 + 0.01, cz + width * 0.5 + 0.18, depth, CURB_H + 0.02, 0.36, colCurb);
        const xOut = cx + dirSign * depth * 0.5;
        const xIn = cx - dirSign * depth * 0.5;
        const q0 = [xOut, hLo, cz - width * 0.5];
        const q1 = [xOut, hLo, cz + width * 0.5];
        const q2 = [xIn, hHi, cz + width * 0.5];
        const q3 = [xIn, hHi, cz - width * 0.5];
        if (dirSign < 0) m.addFlatQuad(q0, q1, q2, q3, shadeColor(colSidewalkTile, 0.88));
        else m.addFlatQuad(q1, q0, q3, q2, shadeColor(colSidewalkTile, 0.88));
        const nRibs = 6;
        for (let r = 1; r <= nRibs; r++) {
          const t = r / (nRibs + 1);
          const rx = xOut + (xIn - xOut) * t;
          const ry = hLo + (hHi - hLo) * t + 0.005;
          m.addBox(rx, ry, cz, 0.08, 0.012, width - 0.24, colCharcoal);
        }
        for (const bz of [cz - width * 0.5 - 0.22, cz + width * 0.5 + 0.22]) {
          ir.addCylinder(xOut - dirSign * 0.35, CURB_H, bz, 0.085, 0.075, 0.78, 10, colIronDark);
          ir.addSphere(xOut - dirSign * 0.35, CURB_H + 0.80, bz, 0.085, 0.06, 0.085, 6, 10, colBronze);
        }
      }
    }

    // Recessed aprons on North service lane and East/West flanks (away from entrance_main)
    addDrivewayApron(-14.0, -34.8, 5.2, 2.4, "z", -1);
    addDrivewayApron(14.0, -34.8, 5.2, 2.4, "z", -1);
    addDrivewayApron(-26.8, -20.5, 4.8, 2.4, "x", -1);
    addDrivewayApron(26.8, -20.5, 4.8, 2.4, "x", 1);
    addDrivewayApron(-26.8, 18.5, 4.6, 2.4, "x", -1);
    addDrivewayApron(26.8, 18.5, 4.6, 2.4, "x", 1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside 0.16m banquetas!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const pPit = createPrimPool(grp, matConcrete, "tree_pit_curbs");
    const pSoil = createPrimPool(grp, matBotanical, "tree_pit_soil");
    const pGrate = createPrimPool(grp, matIron, "tree_pit_grates");
    const pTree = createPrimPool(grp, matBotanical, "tree_canopies");

    function addTreePitWithTree(cx, cz, size, height, blossomCol, seed) {
      const pm = pPit.get(120);
      const sm = pSoil.get(40);
      const gm = pGrate.get(180);
      const half = size * 0.5;
      const rimH = 0.14;
      const rimT = 0.18;
      // Raised stone tree pit curb frame resting on 0.16m banqueta
      pm.addBox(cx, CURB_H + rimH * 0.5, cz + half - rimT * 0.5, size, rimH, rimT, colCurb);
      pm.addBox(cx, CURB_H + rimH * 0.5, cz - half + rimT * 0.5, size, rimH, rimT, colCurb);
      pm.addBox(cx - half + rimT * 0.5, CURB_H + rimH * 0.5, cz, rimT, rimH, size - rimT * 2, colCurb);
      pm.addBox(cx + half - rimT * 0.5, CURB_H + rimH * 0.5, cz, rimT, rimH, size - rimT * 2, colCurb);
      // Dark soil bed
      sm.addBox(cx, CURB_H + 0.04, cz, size - rimT * 2, 0.08, size - rimT * 2, colSoil);
      // Cast-iron radial guard strips around trunk base
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 4;
        gm.addBox(cx, CURB_H + 0.095, cz, size - rimT * 2.2, 0.018, 0.045, colIronDark, { yaw: ang });
      }
      // Sculpted Guadalajara park tree cluster
      pTree.get(2800).addTreeCluster(
        cx,
        CURB_H + 0.08,
        cz,
        1,
        0.0,
        height,
        colTrunk,
        blossomCol,
        {
          seed,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: CURB_H,
        }
      );
    }

    // South banqueta lining Av. Sebastian Bach (Z = 30.2, well clear of entrance_main X=[-6,+6])
    const southTrees = [
      [-22.5, 30.3, 2.2, 8.6, colPrimavera, 8401],
      [-15.0, 30.3, 2.2, 7.8, colFoliage, 8402],
      [-8.5, 30.3, 2.1, 8.2, colTabachin, 8403],
      [8.5, 30.3, 2.1, 8.4, colPrimavera, 8404],
      [15.0, 30.3, 2.2, 7.9, colFoliageLight, 8405],
      [22.5, 30.3, 2.2, 8.8, colTabachin, 8406],
    ];
    for (const [x, z, s, h, col, seed] of southTrees) {
      addTreePitWithTree(x, z, s, h, col, seed);
    }

    // Central Parque Metropolitano Paseo planters (Z = 0.0, flanked between North & South blocks)
    const paseoTrees = [
      [-20.0, 0.0, 2.8, 9.6, colFoliage, 8411],
      [-11.0, 0.0, 2.6, 8.8, colPrimavera, 8412],
      [-3.5, -1.8, 2.2, 7.4, colTabachin, 8413],
      [3.5, 1.8, 2.2, 7.6, colPrimavera, 8414],
      [11.0, 0.0, 2.6, 9.0, colFoliageLight, 8415],
      [20.0, 0.0, 2.8, 9.4, colFoliage, 8416],
    ];
    for (const [x, z, s, h, col, seed] of paseoTrees) {
      addTreePitWithTree(x, z, s, h, col, seed);
    }

    // Low ornamental park hedges inside the central paseo
    for (const hx of [-15.5, 15.5]) {
      pPit.get(32).addBox(hx, CURB_H + 0.22, 0.0, 3.8, 0.44, 1.4, colSand);
      pTree.get(64).addBox(hx, CURB_H + 0.62, 0.0, 3.4, 0.46, 1.05, colJade);
    }

    // North perimeter banqueta trees (Z = -33.5)
    const northTrees = [
      [-22.0, -33.3, 2.2, 8.4, colFoliageLight, 8421],
      [-6.0, -33.3, 2.2, 9.0, colPrimavera, 8422],
      [6.0, -33.3, 2.2, 8.6, colFoliage, 8423],
      [22.0, -33.3, 2.2, 8.2, colTabachin, 8424],
    ];
    for (const [x, z, s, h, col, seed] of northTrees) {
      addTreePitWithTree(x, z, s, h, col, seed);
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (+Z face strictly at Z = 27.50, HOLLOW portal!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pMason = createPrimPool(grp, matMasonry, "south_masonry");
    const pGlass = createPrimPool(grp, matGlass, "south_glass");
    const pIron = createPrimPool(grp, matIron, "south_iron");
    const pWood = createPrimPool(grp, matTerracotta, "south_wood_terra");

    const baseY = CURB_H;
    const midZ = (SOUTH_BACK_Z + SOUTH_FACADE_Z) * 0.5;
    const fullD = SOUTH_FACADE_Z - SOUTH_BACK_Z; // 17.0m

    // --- WEST WING (X: -23.0 .. -9.0, 2-to-3 stories stepped) ---
    const wH = 10.6;
    pMason.get(40).addBox(-16.0, baseY + wH * 0.5, midZ, 14.0, wH, fullD, colCream);
    // Ground floor arcade along +Z front (west wing)
    pMason.get(900).addArcadeRow(-16.0, baseY, SOUTH_FACADE_Z - 0.65, 4, 3.3, 4.1, 1.3, 0.48, colSand, {
      segs: 12,
      keystone: true,
    });
    // Cornice molding
    pMason.get(400).addCorniceProfile(-16.0, baseY + wH - 0.35, midZ, 14.2, 0.36, null, colWhite, {
      wrapRect: [14.2, fullD + 0.2],
      height: 0.45,
    });
    // Upper recessed windows & balconies (+Z)
    for (let i = 0; i < 4; i++) {
      const wx = -21.0 + i * 3.35;
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.1, SOUTH_FACADE_Z, 1, 1.7, 2.3, true, colSand);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 8.0, SOUTH_FACADE_Z, 1, 1.6, 1.9, i % 2 === 0, colSand);
    }
    // West flank windows (-X)
    for (let z = 14.0; z <= 24.0; z += 3.3) {
      addSideWindowBay(pMason, pGlass, pIron, -23.0, -1, baseY + 1.4, z, 1.8, 2.2, colSand);
      addSideWindowBay(pMason, pGlass, pIron, -23.0, -1, baseY + 5.2, z, 1.8, 2.1, colSand);
      addSideWindowBay(pMason, pGlass, pIron, -23.0, -1, baseY + 8.0, z, 1.6, 1.8, colSand);
    }
    // Back (-Z facing central paseo) windows
    for (let i = 0; i < 4; i++) {
      const wx = -21.0 + i * 3.35;
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.1, SOUTH_BACK_Z, -1, 1.7, 2.2, false, colSand);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 8.0, SOUTH_BACK_Z, -1, 1.6, 1.8, false, colSand);
    }

    // --- CENTER PAVILION (X: -9.0 .. +9.0, 5 stories stepped, HOLLOW entrance_main!) ---
    // CRITICAL: Ground floor wall (Y: baseY .. baseY + ENT_H) MUST be split around X in [-2.0, +2.0] and Z in [21.3, 27.5]!
    const cH = 16.0;
    const foyerBackZ = SOUTH_FACADE_Z - ENT_DEPTH; // 21.30
    const rearCoreD = foyerBackZ - SOUTH_BACK_Z; // 10.80
    const rearCoreZ = (SOUTH_BACK_Z + foyerBackZ) * 0.5;
    // Solid rear core behind the hollow vestibule (Z: 10.5 .. 21.3)
    pMason.get(40).addBox(0, baseY + ENT_H * 0.5, rearCoreZ, 18.0, ENT_H, rearCoreD, colSand);
    // Left ground-floor pier bay flanking vestibule (X: -9.0 .. -2.0, Z: 21.3 .. 27.5)
    pMason.get(40).addBox(-5.5, baseY + ENT_H * 0.5, (foyerBackZ + SOUTH_FACADE_Z) * 0.5, 7.0, ENT_H, ENT_DEPTH, colWhite);
    // Right ground-floor pier bay flanking vestibule (X: +2.0 .. +9.0, Z: 21.3 .. 27.5)
    pMason.get(40).addBox(5.5, baseY + ENT_H * 0.5, (foyerBackZ + SOUTH_FACADE_Z) * 0.5, 7.0, ENT_H, ENT_DEPTH, colWhite);
    // Upper stories above the hollow portal (Y: baseY + ENT_H .. baseY + 12.6)
    const midH = 12.6 - ENT_H;
    pMason.get(40).addBox(0, baseY + ENT_H + midH * 0.5, midZ, 18.0, midH, fullD, colWhite);
    // Stepped 5th story penthouse setback (Y: baseY + 12.6 .. baseY + 16.0)
    const topH = cH - 12.6;
    pMason.get(40).addBox(0, baseY + 12.6 + topH * 0.5, midZ - 1.2, 13.6, topH, fullD - 3.6, colCream);

    // Stringcourse & cornice bands on center pavilion
    pMason.get(32).addBox(-5.5, baseY + ENT_H + 0.14, SOUTH_FACADE_Z + 0.10, 7.0, 0.28, 0.26, colTerra);
    pMason.get(32).addBox(5.5, baseY + ENT_H + 0.14, SOUTH_FACADE_Z + 0.10, 7.0, 0.28, 0.26, colTerra);
    // Upper continuous stringcourse above doorway
    pMason.get(32).addBox(0, baseY + ENT_H + 0.14, SOUTH_FACADE_Z + 0.10, 18.2, 0.28, 0.28, colTerra);
    pMason.get(400).addCorniceProfile(0, baseY + 12.25, midZ, 18.2, 0.42, null, colSand, {
      wrapRect: [18.2, fullD + 0.24],
      height: 0.48,
    });
    pMason.get(400).addCorniceProfile(0, baseY + cH - 0.35, midZ - 1.2, 13.8, 0.34, null, colWhite, {
      wrapRect: [13.8, fullD - 3.4],
      height: 0.40,
    });

    // Storefront recessed glazing flanking entrance_main
    addWindowBay(pMason, pGlass, pIron, -5.5, baseY + 0.8, SOUTH_FACADE_Z, 1, 3.8, 2.7, false, colSand);
    addWindowBay(pMason, pGlass, pIron, 5.5, baseY + 0.8, SOUTH_FACADE_Z, 1, 3.8, 2.7, false, colSand);

    // Upper floor windows & wrought-iron balconies (Levels 2, 3, 4 on center pavilion)
    for (const fy of [baseY + 5.0, baseY + 8.4]) {
      for (const wx of [-6.4, -2.2, 2.2, 6.4]) {
        addWindowBay(pMason, pGlass, pIron, wx, fy, SOUTH_FACADE_Z, 1, 1.85, 2.35, true, colSand);
      }
      // Paseo-facing (-Z) windows
      for (const wx of [-6.4, -2.2, 2.2, 6.4]) {
        addWindowBay(pMason, pGlass, pIron, wx, fy, SOUTH_BACK_Z, -1, 1.85, 2.2, false, colSand);
      }
    }
    // 5th-story stepped gallery windows
    for (const wx of [-4.2, 0.0, 4.2]) {
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 13.2, SOUTH_FACADE_Z - 3.0, 1, 2.1, 2.0, false, colTerra);
    }
    // Timber brise-soleil louver fins flanking upper center bays
    for (let lx = -1.1; lx <= 1.1; lx += 0.32) {
      pWood.get(32).addBox(lx, baseY + 8.2, SOUTH_FACADE_Z + 0.24, 0.06, 6.6, 0.28, colWoodLight);
    }

    // --- EAST WING (X: +9.0 .. +23.0, 4 stories stepped terracotta brick) ---
    const eH = 13.2;
    pMason.get(40).addBox(16.0, baseY + eH * 0.5, midZ, 14.0, eH, fullD, colTerra);
    // Ground floor arcade along +Z front (east wing)
    pMason.get(900).addArcadeRow(16.0, baseY, SOUTH_FACADE_Z - 0.65, 4, 3.3, 4.1, 1.3, 0.48, colCream, {
      segs: 12,
      keystone: true,
    });
    pMason.get(400).addCorniceProfile(16.0, baseY + eH - 0.38, midZ, 14.2, 0.38, null, colCream, {
      wrapRect: [14.2, fullD + 0.22],
      height: 0.46,
    });
    for (let i = 0; i < 4; i++) {
      const wx = 11.0 + i * 3.35;
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.1, SOUTH_FACADE_Z, 1, 1.75, 2.25, true, colCream);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 8.6, SOUTH_FACADE_Z, 1, 1.65, 2.15, i % 2 === 1, colCream);
    }
    for (let z = 14.0; z <= 24.0; z += 3.3) {
      addSideWindowBay(pMason, pGlass, pIron, 23.0, 1, baseY + 1.4, z, 1.8, 2.2, colCream);
      addSideWindowBay(pMason, pGlass, pIron, 23.0, 1, baseY + 5.2, z, 1.8, 2.1, colCream);
      addSideWindowBay(pMason, pGlass, pIron, 23.0, 1, baseY + 8.6, z, 1.6, 2.0, colCream);
    }
    for (let i = 0; i < 4; i++) {
      const wx = 11.0 + i * 3.35;
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.1, SOUTH_BACK_Z, -1, 1.75, 2.2, false, colCream);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 8.6, SOUTH_BACK_Z, -1, 1.65, 2.0, false, colCream);
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN walkable portal at Z = +27.50m, hollow depth 6.2m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pStone = createPrimPool(grp, matMasonry, "entrance_portal_stone");
    const pWood = createPrimPool(grp, matTerracotta, "entrance_canopy_wood");
    const pIron = createPrimPool(grp, matIron, "entrance_frame_iron");
    const pGlow = createPrimPool(grp, matWarmOled, "entrance_oled_warm");
    const pGlass = createPrimPool(grp, matGlass, "entrance_rear_doors");

    const baseY = CURB_H;
    const fZ = SOUTH_FACADE_Z; // 27.50
    const bZ = fZ - ENT_DEPTH; // 21.30
    const hw = ENT_W * 0.5; // 2.0

    // Sculpted flanking cantera portal piers (strictly outside [-2.0, +2.0] clear opening!)
    pStone.get(64).addBox(-hw - 0.36, baseY + ENT_H * 0.5, fZ + 0.14, 0.72, ENT_H + 0.16, 0.52, colSand);
    pStone.get(64).addBox(hw + 0.36, baseY + ENT_H * 0.5, fZ + 0.14, 0.72, ENT_H + 0.16, 0.52, colSand);
    // Portal header lintel strictly above opening Y >= baseY + ENT_H
    pStone.get(64).addBox(0, baseY + ENT_H + 0.28, fZ + 0.16, ENT_W + 1.5, 0.56, 0.58, colSand);
    // Projecting timber & steel marquee canopy over sidewalk
    pIron.get(64).addBox(0, baseY + ENT_H + 0.08, fZ + 1.35, ENT_W + 2.2, 0.18, 2.55, colIronDark);
    for (let sx = -2.7; sx <= 2.7; sx += 0.36) {
      pWood.get(32).addBox(sx, baseY + ENT_H - 0.04, fZ + 1.35, 0.14, 0.09, 2.35, colWoodLight);
    }
    // Warm amber OLED soffit accent strip under canopy & fascia
    pGlow.get(40).addBox(0, baseY + ENT_H - 0.06, fZ + 2.48, ENT_W + 1.8, 0.06, 0.08, colAmber);
    pGlow.get(40).addBox(0, baseY + ENT_H + 0.10, fZ + 2.64, ENT_W + 1.4, 0.06, 0.05, colOrange);

    // Interior hollow vestibule floor (Y = 0.16m flush with banqueta)
    pStone.get(32).addBox(0, baseY + 0.01, (bZ + fZ) * 0.5, ENT_W, 0.02, ENT_DEPTH, shadeColor(colWhite, 0.96));
    // Interior side walls & coffered ceiling
    pStone.get(32).addBox(-hw - 0.06, baseY + ENT_H * 0.5, (bZ + fZ) * 0.5, 0.12, ENT_H, ENT_DEPTH, shadeColor(colCream, 0.92));
    pStone.get(32).addBox(hw + 0.06, baseY + ENT_H * 0.5, (bZ + fZ) * 0.5, 0.12, ENT_H, ENT_DEPTH, shadeColor(colCream, 0.92));
    pStone.get(32).addBox(0, baseY + ENT_H - 0.08, (bZ + fZ) * 0.5, ENT_W, 0.16, ENT_DEPTH, shadeColor(colWhite, 0.88));
    // Interior wood slat wainscot ribs
    for (let z = bZ + 0.5; z <= fZ - 0.4; z += 0.65) {
      pWood.get(32).addBox(-hw + 0.02, baseY + 1.2, z, 0.05, 2.2, 0.16, colWood);
      pWood.get(32).addBox(hw - 0.02, baseY + 1.2, z, 0.05, 2.2, 0.16, colWood);
      pGlow.get(16).addBox(0, baseY + ENT_H - 0.18, z, ENT_W - 0.8, 0.04, 0.08, colAmber);
    }
    // Rear lobby glazed double doors at Z = bZ
    pGlass.get(32).addBox(0, baseY + 1.45, bZ + 0.08, 2.6, 2.9, 0.06, colGlassTint);
    pIron.get(64).addBox(0, baseY + 1.45, bZ + 0.10, 0.08, 2.9, 0.09, colIronDark);
    pIron.get(64).addBox(-1.32, baseY + 1.45, bZ + 0.10, 0.08, 2.9, 0.09, colIronDark);
    pIron.get(64).addBox(1.32, baseY + 1.45, bZ + 0.10, 0.08, 2.9, 0.09, colIronDark);
    pIron.get(64).addBox(0, baseY + 2.92, bZ + 0.10, 2.72, 0.10, 0.10, colIronDark);
    // Brass push handles
    pIron.get(32).addBox(-0.18, baseY + 1.12, bZ + 0.18, 0.04, 0.52, 0.08, colBronze);
    pIron.get(32).addBox(0.18, baseY + 1.12, bZ + 0.18, 0.04, 0.52, 0.08, colBronze);

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (Faces central paseo & -Z perimeter lane)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pMason = createPrimPool(grp, matMasonry, "north_masonry");
    const pGlass = createPrimPool(grp, matGlass, "north_glass");
    const pIron = createPrimPool(grp, matIron, "north_iron");
    const pWood = createPrimPool(grp, matTerracotta, "north_wood");

    const baseY = CURB_H;
    const midZ = (NORTH_BACK_Z + NORTH_FACADE_Z) * 0.5;
    const fullD = NORTH_FACADE_Z - NORTH_BACK_Z; // 20.0m

    // West wing (4 stories stepped, warm sand)
    const nwH = 13.0;
    pMason.get(40).addBox(-15.5, baseY + nwH * 0.5, midZ, 15.0, nwH, fullD, colSand);
    pMason.get(900).addArcadeRow(-15.5, baseY, NORTH_FACADE_Z - 0.65, 4, 3.6, 4.2, 1.3, 0.52, colCream, {
      segs: 12,
      keystone: true,
    });
    pMason.get(400).addCorniceProfile(-15.5, baseY + nwH - 0.36, midZ, 15.2, 0.36, null, colWhite, {
      wrapRect: [15.2, fullD + 0.22],
      height: 0.44,
    });
    for (let i = 0; i < 4; i++) {
      const wx = -21.0 + i * 3.6;
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.2, NORTH_FACADE_Z, 1, 1.8, 2.25, true, colCream);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 8.7, NORTH_FACADE_Z, 1, 1.7, 2.15, i % 2 === 0, colCream);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.2, NORTH_BACK_Z, -1, 1.8, 2.1, false, colCream);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 8.7, NORTH_BACK_Z, -1, 1.7, 2.0, false, colCream);
    }

    // Center stepped tower (5 stories, cream & terracotta)
    const ncH = 16.4;
    pMason.get(40).addBox(0, baseY + 12.8 * 0.5, midZ, 16.0, 12.8, fullD, colCream);
    pMason.get(40).addBox(0, baseY + 12.8 + (ncH - 12.8) * 0.5, midZ, 12.2, ncH - 12.8, fullD - 4.0, colWhite);
    pMason.get(400).addCorniceProfile(0, baseY + 12.45, midZ, 16.2, 0.40, null, colTerra, {
      wrapRect: [16.2, fullD + 0.22],
      height: 0.46,
    });
    pMason.get(400).addCorniceProfile(0, baseY + ncH - 0.34, midZ, 12.4, 0.32, null, colSand, {
      wrapRect: [12.4, fullD - 3.8],
      height: 0.40,
    });
    for (const fy of [baseY + 1.2, baseY + 5.2, baseY + 8.7]) {
      for (const wx of [-5.2, -1.75, 1.75, 5.2]) {
        addWindowBay(pMason, pGlass, pIron, wx, fy, NORTH_FACADE_Z, 1, 1.8, 2.25, fy > baseY + 2.0, colSand);
        addWindowBay(pMason, pGlass, pIron, wx, fy, NORTH_BACK_Z, -1, 1.8, 2.1, false, colSand);
      }
    }
    for (const wx of [-3.6, 0.0, 3.6]) {
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 13.4, NORTH_FACADE_Z - 2.0, 1, 2.0, 1.9, false, colTerra);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 13.4, NORTH_BACK_Z + 2.0, -1, 2.0, 1.9, false, colTerra);
    }

    // East wing (3 stories stepped, warm terracotta)
    const neH = 10.2;
    pMason.get(40).addBox(15.5, baseY + neH * 0.5, midZ, 15.0, neH, fullD, colTerra);
    pMason.get(900).addArcadeRow(15.5, baseY, NORTH_FACADE_Z - 0.65, 4, 3.6, 4.1, 1.3, 0.52, colWhite, {
      segs: 12,
      keystone: true,
    });
    pMason.get(400).addCorniceProfile(15.5, baseY + neH - 0.34, midZ, 15.2, 0.34, null, colCream, {
      wrapRect: [15.2, fullD + 0.22],
      height: 0.42,
    });
    for (let i = 0; i < 4; i++) {
      const wx = 10.0 + i * 3.6;
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.2, NORTH_FACADE_Z, 1, 1.8, 2.25, true, colWhite);
      addWindowBay(pMason, pGlass, pIron, wx, baseY + 5.2, NORTH_BACK_Z, -1, 1.8, 2.1, false, colWhite);
    }
    // Wood louver sunscreens along east wing paseo front
    for (let z = -27.5; z <= -13.5; z += 3.5) {
      addSideWindowBay(pMason, pGlass, pIron, 23.0, 1, baseY + 1.4, z, 1.8, 2.2, colWhite);
      addSideWindowBay(pMason, pGlass, pIron, 23.0, 1, baseY + 5.2, z, 1.8, 2.1, colWhite);
      addSideWindowBay(pMason, pGlass, pIron, -23.0, -1, baseY + 1.4, z, 1.8, 2.2, colCream);
      addSideWindowBay(pMason, pGlass, pIron, -23.0, -1, baseY + 5.2, z, 1.8, 2.1, colCream);
      addSideWindowBay(pMason, pGlass, pIron, -23.0, -1, baseY + 8.7, z, 1.7, 2.0, colCream);
    }
    for (let lx = 11.4; lx <= 19.6; lx += 0.45) {
      pWood.get(32).addBox(lx, baseY + 7.8, NORTH_FACADE_Z + 0.22, 0.06, 2.8, 0.26, colWood);
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const pDeck = createPrimPool(grp, matConcrete, "azotea_decks_parapets");
    const pTile = createPrimPool(grp, matTerracotta, "azotea_terracotta_tiles");
    const pIron = createPrimPool(grp, matIron, "azotea_mep_solar");
    const pGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    const baseY = CURB_H;

    function addAzoteaRoof(cx, yDeck, cz, wX, dZ, parapetH = 0.85, tileAccent = false) {
      const dm = pDeck.get(160);
      const tm = pTile.get(160);
      const im = pIron.get(160);
      // White elastomeric roof deck
      dm.addBox(cx, yDeck + 0.06, cz, wX - 0.5, 0.12, dZ - 0.5, colWhite);
      // Perimeter parapet walls + terracotta coping cap
      const pt = 0.34;
      dm.addBox(cx, yDeck + parapetH * 0.5, cz + dZ * 0.5 - pt * 0.5, wX, parapetH, pt, colWhite);
      dm.addBox(cx, yDeck + parapetH * 0.5, cz - dZ * 0.5 + pt * 0.5, wX, parapetH, pt, colWhite);
      dm.addBox(cx - wX * 0.5 + pt * 0.5, yDeck + parapetH * 0.5, cz, pt, parapetH, dZ - pt * 2, colWhite);
      dm.addBox(cx + wX * 0.5 - pt * 0.5, yDeck + parapetH * 0.5, cz, pt, parapetH, dZ - pt * 2, colWhite);

      tm.addBox(cx, yDeck + parapetH + 0.05, cz + dZ * 0.5 - pt * 0.5, wX + 0.12, 0.10, pt + 0.12, colTerra);
      tm.addBox(cx, yDeck + parapetH + 0.05, cz - dZ * 0.5 + pt * 0.5, wX + 0.12, 0.10, pt + 0.12, colTerra);
      tm.addBox(cx - wX * 0.5 + pt * 0.5, yDeck + parapetH + 0.05, cz, pt + 0.12, 0.10, dZ, colTerra);
      tm.addBox(cx + wX * 0.5 - pt * 0.5, yDeck + parapetH + 0.05, cz, pt + 0.12, 0.10, dZ, colTerra);

      if (tileAccent) {
        pTile.get(1600).addPitchedTileRoof(cx, yDeck + 0.12, cz, wX * 0.52, 1.35, dZ * 0.42, colTerra, {
          ridgeAlong: "x",
          overhang: 0.35,
          tilePitch: 0.42,
          maxCourses: 18,
          groundY: yDeck,
        });
      }

      // Skylight pyramid/frame
      const skX = cx - wX * 0.22;
      const skZ = cz + dZ * 0.16;
      dm.addBox(skX, yDeck + 0.28, skZ, 2.8, 0.32, 2.2, colSand);
      pGlass.get(32).addBox(skX, yDeck + 0.48, skZ, 2.4, 0.10, 1.8, colAmber);
      im.addBox(skX, yDeck + 0.54, skZ, 2.5, 0.06, 0.08, colIronDark);
      im.addBox(skX, yDeck + 0.54, skZ, 0.08, 0.06, 1.9, colIronDark);

      // Solar water heater array
      for (const sOff of [-1.4, 1.4]) {
        const hx = cx + wX * 0.24 + sOff;
        const hz = cz - dZ * 0.2;
        im.addBox(hx, yDeck + 0.55, hz, 1.8, 0.08, 1.3, colSolar);
        im.addCylinder(hx - 0.85, yDeck + 0.12, hz - 0.52, 0.04, 0.04, 0.88, 6, colIronDark);
        im.addCylinder(hx + 0.85, yDeck + 0.12, hz - 0.52, 0.04, 0.04, 0.88, 6, colIronDark);
        // Thermal storage cylinder
        im.addBox(hx, yDeck + 0.92, hz - 0.54, 1.85, 0.42, 0.42, colCharcoal);
      }

      // Screened HVAC unit
      const vx = cx - wX * 0.24;
      const vz = cz - dZ * 0.22;
      dm.addBox(vx, yDeck + 0.55, vz, 2.6, 0.90, 2.0, colSand);
      for (let ly = 0.25; ly <= 0.82; ly += 0.16) {
        im.addBox(vx, yDeck + ly, vz + 1.02, 2.3, 0.04, 0.06, colCharcoal);
        im.addBox(vx, yDeck + ly, vz - 1.02, 2.3, 0.04, 0.06, colCharcoal);
      }

      // Traditional rooftop tinaco on concrete plinth
      const tx = cx + wX * 0.34;
      const tz = cz + dZ * 0.24;
      dm.addBox(tx, yDeck + 0.35, tz, 1.3, 0.52, 1.3, colCurb);
      im.addCylinder(tx, yDeck + 0.62, tz, 0.56, 0.54, 1.12, 12, colTinaco);
      im.addCylinder(tx, yDeck + 1.74, tz, 0.54, 0.22, 0.18, 12, colTinaco);
    }

    // South Block Azoteas
    addAzoteaRoof(-16.0, baseY + 10.6, 19.0, 14.0, 17.0, 0.88, true);
    addAzoteaRoof(0.0, baseY + 16.0, 17.8, 13.6, 13.4, 0.82, false);
    addAzoteaRoof(16.0, baseY + 13.2, 19.0, 14.0, 17.0, 0.88, true);

    // North Block Azoteas
    addAzoteaRoof(-15.5, baseY + 13.0, -20.5, 15.0, 20.0, 0.88, true);
    addAzoteaRoof(0.0, baseY + 16.4, -20.5, 12.2, 16.0, 0.80, false);
    addAzoteaRoof(15.5, baseY + 10.2, -20.5, 15.0, 20.0, 0.88, true);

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
    const pIron = createPrimPool(grp, matIron, "street_iron");
    const pGlow = createPrimPool(grp, matWarmOled, "street_oled_warm");
    const pSign = createPrimPool(grp, matMasonry, "park_signage_jade");
    const pWood = createPrimPool(grp, matTerracotta, "park_benches_wood");

    const baseY = CURB_H;

    function addStreetlamp(x, z, yaw = 0) {
      const im = pIron.get(220);
      const gm = pGlow.get(120);
      const h = 5.4;
      // Stepped base plinth
      im.addCylinder(x, baseY, z, 0.22, 0.16, 0.45, 10, colIronDark);
      im.addCylinder(x, baseY + 0.45, z, 0.11, 0.065, h - 0.45, 10, colCharcoal);
      // Curved bracket arm facing street
      const ax = Math.sin(yaw);
      const az = Math.cos(yaw);
      im.addTube(
        [
          [x, baseY + h - 0.1, z],
          [x + ax * 0.45, baseY + h + 0.35, z + az * 0.45],
          [x + ax * 1.15, baseY + h + 0.30, z + az * 1.15],
        ],
        0.042,
        6,
        colIronDark
      );
      // Warm OLED lantern hood & globe
      im.addCylinder(x + ax * 1.15, baseY + h + 0.16, z + az * 1.15, 0.26, 0.12, 0.14, 10, colIronDark);
      gm.addSphere(x + ax * 1.15, baseY + h + 0.06, z + az * 1.15, 0.18, 0.12, 0.18, 6, 10, colAmber);
    }

    function addBench(cx, cz, yaw = 0) {
      const wm = pWood.get(120);
      const im = pIron.get(96);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      // Legs
      for (const lx of [-0.72, 0.72]) {
        const px = cx + lx * cy;
        const pz = cz - lx * sy;
        im.addBox(px, baseY + 0.22, pz, 0.08, 0.44, 0.50, colIronDark, { yaw });
        im.addBox(px, baseY + 0.62, pz - 0.22 * cy, 0.08, 0.42, 0.08, colIronDark, { yaw });
      }
      // Wood slats
      wm.addBox(cx, baseY + 0.46, cz, 1.85, 0.07, 0.46, colWoodLight, { yaw });
      wm.addBox(cx, baseY + 0.72, cz - 0.22 * cy, 1.85, 0.32, 0.07, colWood, { yaw });
    }

    function addBollard(x, z) {
      const im = pIron.get(100);
      const gm = pGlow.get(40);
      im.addCylinder(x, baseY, z, 0.10, 0.09, 0.82, 10, colCharcoal);
      gm.addCylinder(x, baseY + 0.70, z, 0.095, 0.095, 0.06, 10, colAmber);
      im.addCylinder(x, baseY + 0.82, z, 0.09, 0.04, 0.06, 10, colIronDark);
    }

    // Streetlamps along Av. Sebastian Bach (+Z), clear of entrance_main centerline
    for (const lx of [-24.0, -14.0, -6.2, 6.2, 14.0, 24.0]) {
      addStreetlamp(lx, 32.15, 0.0);
    }
    // Streetlamps along central paseo
    for (const lx of [-18.0, -6.0, 6.0, 18.0]) {
      addStreetlamp(lx, 3.2, Math.PI);
    }
    // Streetlamps along north perimeter lane
    for (const lx of [-18.0, 0.0, 18.0]) {
      addStreetlamp(lx, -35.15, Math.PI);
    }

    // Bollards flanking entrance_main plaza & corners
    for (const bx of [-5.2, -3.4, 3.4, 5.2]) {
      addBollard(bx, 32.25);
    }
    for (const bx of [-25.0, -23.6, 23.6, 25.0]) {
      addBollard(bx, 32.25);
    }

    // Park benches along Av. Sebastian Bach & central paseo
    addBench(-18.5, 29.0, 0.0);
    addBench(18.5, 29.0, 0.0);
    addBench(-15.5, 2.3, 0.0);
    addBench(-6.5, 2.3, 0.0);
    addBench(6.5, 2.3, 0.0);
    addBench(15.5, 2.3, 0.0);

    // Park directional signage pylons (#2D6A4F jade green + warm bronze + amber OLED strip)
    for (const [sx, sz, yaw] of [[-4.8, 29.2, 0.25], [24.2, 0.0, -Math.PI * 0.5]]) {
      const sm = pSign.get(64);
      const im = pIron.get(64);
      const gm = pGlow.get(32);
      sm.addBox(sx, baseY + 1.35, sz, 0.92, 2.45, 0.16, colJade, { yaw });
      im.addBox(sx, baseY + 0.12, sz, 1.04, 0.24, 0.28, colIronDark, { yaw });
      im.addBox(sx, baseY + 2.60, sz, 0.98, 0.08, 0.20, colBronze, { yaw });
      gm.addBox(sx, baseY + 2.28, sz, 0.78, 0.10, 0.19, colAmber, { yaw });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Root node with exact requiredParts child ordering (no mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const orderedNames = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    "entrance_main",
  ];
  const childIndices = orderedNames.map((n) => {
    const idx = nodeMap.get(n);
    if (idx === undefined) throw new Error(`Missing required child node: ${n}`);
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childIndices,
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...orderedNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: SOUTH_FACADE_Z,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | kb=${stats.kb} | nodes=${stats.nodes} | minY=${stats.bboxMin[1]} | maxY=${stats.bboxMax[1]}`);
}

buildC84();
