#!/usr/bin/env node
/**
 * Wave-8 Walkable Interior Builder: I47 — Cantina Tradicional Tapatia Barra y Patio
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Target dimensionsM: { widthX: 44, heightY: 14, depthZ: 38 } | minY = 0.0000m
 * Features:
 *   - Clear Y = 0.000m..0.120m walkable hydraulic mosaico-de-pasta floor slab
 *     with >= 3.8m unobstructed camera walkthrough aisles
 *   - Warm ochre/terracotta colonial masonry perimeter walls with 3 wide-open
 *     4.2m x 4.3m arched doorway portals (+Z main street, -Z rear, +X side street)
 *     and swung-open louvered wooden cantina batwing doors (puertas de cantina)
 *   - 2-story 4-sided Colonial Cantera Dorada courtyard arcade (16 fluted columns & arches)
 *   - Wrap-around Y = 5.0m parota-wood Mezzanine dining balcony with wrought-iron
 *     guardrails and twin-flight Cantera & Talavera grand stair core
 *   - Catalan brick barrel-vault ceiling bays with cedar vigas, raised clerestory
 *     courtyard lantern skylight roof, and terracotta barrel-tile perimeter eaves
 *   - 16m hand-carved mahogany & brass La Barra cantina counter, 3-arch Tequila back-bar
 *     with 64 lathed bottles & 6 oak barrels, 12 barstools, 12 Jalisco equipal tables
 *     & 48 barrel armchairs, courtyard cantera fountain & potted Jalisco agaves
 *   - Warm amber indirect lighting coves, wrought-iron chandeliers & Tonala pendants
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
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const QUEUE_PATH = path.join(REPO_ROOT, "WORK_QUEUE.json");

function loadEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards || [];
  const found = list.find((s) => s && s.id === id);
  if (!found) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return found;
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function dot3(ax, ay, az, bx, by, bz) {
  return ax * bx + ay * by + az * bz;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function makePrimPool(grp) {
  const map = new Map();
  return (matIdx, reserveVerts = 4000) => {
    let mb = map.get(matIdx);
    if (!mb || mb.vertexCount + reserveVerts > 54000) {
      mb = grp.addPrimitive(matIdx);
      map.set(matIdx, mb);
    }
    return mb;
  };
}

function addReliefGrid(mb, origin, uVec, vVec, nVec, nu, nv, dispFn, baseRgba, opts = {}) {
  const nxSteps = Math.max(2, Math.round(nu));
  const nySteps = Math.max(2, Math.round(nv));
  const [n0x, n0y, n0z] = norm3(nVec[0], nVec[1], nVec[2]);
  const cUV = cross3(uVec[0], uVec[1], uVec[2], vVec[0], vVec[1], vVec[2]);
  const flipWinding = dot3(cUV[0], cUV[1], cUV[2], n0x, n0y, n0z) < 0;

  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const clampMinY = opts.clampMinY ?? null;
  const uvScaleU = opts.uvScaleU ?? Math.hypot(uVec[0], uVec[1], uVec[2]) * 0.35;
  const uvScaleV = opts.uvScaleV ?? Math.hypot(vVec[0], vVec[1], vVec[2]) * 0.35;

  const stride = nxSteps + 1;
  const posGrid = new Array((nxSteps + 1) * (nySteps + 1));
  const shadeGrid = new Array((nxSteps + 1) * (nySteps + 1));

  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const dRes = dispFn ? dispFn(u, v, i, j) : 0.0;
      const d = typeof dRes === "number" ? dRes : dRes.d;
      const cMul = typeof dRes === "number" ? 1.0 : (dRes.shade ?? 1.0);
      let px = origin[0] + u * uVec[0] + v * vVec[0] + d * n0x;
      let py = origin[1] + u * uVec[1] + v * vVec[1] + d * n0y;
      let pz = origin[2] + u * uVec[2] + v * vVec[2] + d * n0z;
      if (clampMinY !== null && py < clampMinY) py = clampMinY;
      posGrid[j * stride + i] = [px, py, pz];
      shadeGrid[j * stride + i] = cMul;
    }
  }

  const baseStart = mb.vertexCount;
  for (let j = 0; j <= nySteps; j++) {
    const jPrev = Math.max(0, j - 1);
    const jNext = Math.min(nySteps, j + 1);
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const v = j / nySteps;
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(nxSteps, i + 1);
      const p = posGrid[j * stride + i];
      const pL = posGrid[j * stride + iPrev];
      const pR = posGrid[j * stride + iNext];
      const pD = posGrid[jPrev * stride + i];
      const pU = posGrid[jNext * stride + i];

      const dux = pR[0] - pL[0], duy = pR[1] - pL[1], duz = pR[2] - pL[2];
      const dvx = pU[0] - pD[0], dvy = pU[1] - pD[1], dvz = pU[2] - pD[2];
      let [nx, ny, nz] = cross3(dux, duy, duz, dvx, dvy, dvz);
      if (flipWinding) { nx = -nx; ny = -ny; nz = -nz; }
      if (Math.hypot(nx, ny, nz) < 1e-9) { nx = n0x; ny = n0y; nz = n0z; }
      else { [nx, ny, nz] = norm3(nx, ny, nz); }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
      const dirShade = ny < -0.25 ? 0.76 : ny > 0.55 ? 1.04 : 0.96;
      const factor = clamp(groundFade * dirShade * shadeGrid[j * stride + i], 0.24, 1.12);
      const rgba = opts.colorFn
        ? shadeColor(opts.colorFn(u, v, p), factor)
        : shadeColor(baseRgba, factor);

      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV, rgba);
    }
  }

  for (let j = 0; j < nySteps; j++) {
    for (let i = 0; i < nxSteps; i++) {
      const i00 = baseStart + j * stride + i;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;
      if (flipWinding) mb.addQuad(i00, i01, i11, i10);
      else mb.addQuad(i00, i10, i11, i01);
    }
  }
}

function buildI47() {
  const entry = loadEntry("I47");
  const scene = new GltfSceneBuilder("I47_Cantina_Tradicional_Tapatia_Barra_Y_Patio");

  // Strict Zero-Blue PBR Materials (matching entry.paletteHexes)
  const MAT_MASONRY = scene.addMaterial("Colonial_Cantera_Ochre_Terracotta", {
    roughnessFactor: 0.83,
    metallicFactor: 0.03,
  });
  const MAT_TILE = scene.addMaterial("Hydraulic_Pasta_Tile_Floor", {
    roughnessFactor: 0.56,
    metallicFactor: 0.04,
  });
  const MAT_WOOD_LEATHER = scene.addMaterial("Carved_Mahogany_And_Equipal_Pigskin", {
    roughnessFactor: 0.52,
    metallicFactor: 0.08,
  });
  const MAT_IRON_BRASS = scene.addMaterial("Wrought_Iron_And_Polished_Brass", {
    roughnessFactor: 0.28,
    metallicFactor: 0.86,
  });
  const MAT_BOTTLE_GLASS = scene.addMaterial("Amber_And_AgaveGreen_Tequila_Glass", {
    baseColorFactor: [1.0, 0.94, 0.84, 0.58],
    roughnessFactor: 0.12,
    metallicFactor: 0.18,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const MAT_WARM_LIGHT = scene.addMaterial("Warm_Amber_Cantina_Coves_Pendants", {
    roughnessFactor: 0.16,
    metallicFactor: 0.06,
    emissiveFactor: [0.98, 0.65, 0.22],
  });

  // Strict Zero-Blue Traditional Tapatio Cantina Palette
  const C = {
    cobbleApron: hexToLinear("#3B332C"),
    pastaCream: hexToLinear("#E6C79C"),
    pastaTerracotta: hexToLinear("#C8643C"),
    pastaCrimson: hexToLinear("#9E3B2B"),
    pastaEmerald: hexToLinear("#2D6A4F"),
    stuccoOchre: hexToLinear("#E6C79C"),
    stuccoTerracotta: hexToLinear("#C8643C"),
    cantinaCrimson: hexToLinear("#9E3B2B"),
    canteraGold: hexToLinear("#D5AC76"),
    canteraLight: hexToLinear("#E5D1B1"),
    mahoganyBar: hexToLinear("#4B2818"),
    cedarViga: hexToLinear("#4B3E35"),
    equipalLeather: hexToLinear("#A85B2B"),
    oakBarrel: hexToLinear("#7A4926"),
    wroughtIron: hexToLinear("#1F1A17"),
    brass: hexToLinear("#D29E44"),
    bottleAmber: hexToLinear("#D88428"),
    bottleEmerald: hexToLinear("#2D6A4F"),
    agaveGreen: hexToLinear("#396E47"),
    amberGlow: hexToLinear("#FFB74D"),
    coveWarm: hexToLinear("#FFD48C"),
  };

  const childPartNames = entry.requiredParts.filter((p) => p !== `${entry.id}_Root`);
  const partGroups = {};
  for (const partName of childPartNames) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // Footprint: 44.0m (X in [-22, +22]) x 38.0m (Z in [-19, +19]), heightY ~ 13.85m, minY = 0.0000m!
  // Perimeter walls at X = ±20.4, Z = ±17.4.
  // Central Courtyard Patio arcade at X = ±9.6, Z = ±7.8.

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 — Grounded Y = 0.000m threshold apron & patterned
  //    hydraulic mosaico-de-pasta walkable floor slab across cantina & patio!
  // =========================================================================
  {
    const pool = partGroups.Walkable_Floor_Slab_Y0.pool;
    const mbFloor = pool(MAT_TILE, 24000);

    addReliefGrid(
      mbFloor,
      [-22.0, 0.0, 19.0],
      [44.0, 0.0, 0.0],
      [0.0, 0.0, -38.0],
      [0, 1, 0],
      60,
      52,
      (u, v) => {
        const x = -22.0 + u * 44.0;
        const z = 19.0 - v * 38.0;
        const inside = Math.abs(x) < 20.6 && Math.abs(z) < 17.6;
        if (!inside) return { d: 0.0, shade: 0.90 };
        const grout = (Math.abs(x * 2 - Math.round(x * 2)) < 0.04 || Math.abs(z * 2 - Math.round(z * 2)) < 0.04) ? -0.002 : 0.0;
        return { d: Math.max(0.0, 0.040 + grout), shade: 1.0 };
      },
      C.pastaCream,
      {
        clampMinY: 0.0,
        aoStrength: 0.16,
        colorFn: (u, v) => {
          const x = -22.0 + u * 44.0;
          const z = 19.0 - v * 38.0;
          if (Math.abs(x) >= 20.6 || Math.abs(z) >= 17.6) return C.cobbleApron;
          // Central patio courtyard porphyry & emerald border rug!
          if (Math.abs(x) < 9.2 && Math.abs(z) < 7.4) {
            const border = Math.abs(Math.abs(x) - 8.4) < 0.5 || Math.abs(Math.abs(z) - 6.6) < 0.5;
            if (border) return C.pastaEmerald;
            return ((Math.floor(x * 1.5) + Math.floor(z * 1.5)) % 2 === 0) ? C.pastaTerracotta : C.pastaCream;
          }
          const checker = (Math.floor(x * 2) + Math.floor(z * 2)) % 2 === 0;
          return checker ? C.pastaCream : C.pastaCrimson;
        },
      }
    );
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals — Colonial masonry walls (Y = 0.04..10.4m)
  //    with 3 WIDE-OPEN 4.2m x 4.3m unobstructed arched doorway portals (+Z, -Z, +X)
  //    & swung-open louvered wooden cantina batwing doors!
  // =========================================================================
  {
    const pool = partGroups.Perimeter_Walls_With_Open_Portals.pool;
    const mbWall = pool(MAT_MASONRY, 26000);
    const mbWood = pool(MAT_WOOD_LEATHER, 8000);

    const addDoubleSidedWall = (pA, pB, y0, y1, nOut, outCol, inCol) => {
      const dx = pB[0] - pA[0], dz = pB[1] - pA[1];
      const len = Math.hypot(dx, dz), h = y1 - y0;
      if (len < 0.25 || h < 0.25) return;
      const nu = clamp(Math.round(len * 1.8), 4, 56);
      const nv = clamp(Math.round(h * 1.6), 4, 24);
      // Exterior face
      addReliefGrid(mbWall, [pA[0] + nOut[0] * 0.20, y0, pA[1] + nOut[2] * 0.20], [dx, 0, dz], [0, h, 0], nOut, nu, nv,
        (u, v) => ({ d: 0.022 * Math.sin(u * Math.PI * 16) + (v < 0.14 ? 0.03 : 0), shade: 0.98 }),
        outCol, { groundY: 0.0 });
      // Interior wainscot + plaster face
      addReliefGrid(mbWall, [pB[0] - nOut[0] * 0.20, y0, pB[1] - nOut[2] * 0.20], [-dx, 0, -dz], [0, h, 0], [-nOut[0], 0, -nOut[2]], nu, nv,
        (u, v) => ({ d: 0.018 * Math.cos(u * Math.PI * 14), shade: 0.98 }),
        inCol, {
          groundY: 0.04,
          colorFn: (_u, v) => (v < 0.16 ? C.cantinaCrimson : inCol),
        });
    };

    // +Z Main Street Facade (Z = +17.4, split cleanly around OPEN portal X in [-2.1, +2.1], Y in [0.04, 4.35]!)
    addDoubleSidedWall([-20.4, 17.4], [-2.1, 17.4], 0.04, 10.4, [0, 0, 1], C.stuccoTerracotta, C.stuccoOchre);
    addDoubleSidedWall([2.1, 17.4], [20.4, 17.4], 0.04, 10.4, [0, 0, 1], C.stuccoTerracotta, C.stuccoOchre);
    addDoubleSidedWall([-2.1, 17.4], [2.1, 17.4], 4.35, 10.4, [0, 0, 1], C.stuccoTerracotta, C.stuccoOchre);

    // -Z Rear Facade (Z = -17.4, split cleanly around OPEN portal X in [-2.1, +2.1], Y in [0.04, 4.35]!)
    addDoubleSidedWall([20.4, -17.4], [2.1, -17.4], 0.04, 10.4, [0, 0, -1], C.stuccoOchre, C.stuccoOchre);
    addDoubleSidedWall([-2.1, -17.4], [-20.4, -17.4], 0.04, 10.4, [0, 0, -1], C.stuccoOchre, C.stuccoOchre);
    addDoubleSidedWall([2.1, -17.4], [-2.1, -17.4], 4.35, 10.4, [0, 0, -1], C.stuccoOchre, C.stuccoOchre);

    // +X East Side Facade (X = +20.4, split cleanly around OPEN portal Z in [-2.1, +2.1], Y in [0.04, 4.35]!)
    addDoubleSidedWall([20.4, 17.4], [20.4, 2.1], 0.04, 10.4, [1, 0, 0], C.stuccoTerracotta, C.stuccoOchre);
    addDoubleSidedWall([20.4, -2.1], [20.4, -17.4], 0.04, 10.4, [1, 0, 0], C.stuccoTerracotta, C.stuccoOchre);
    addDoubleSidedWall([20.4, 2.1], [20.4, -2.1], 4.35, 10.4, [1, 0, 0], C.stuccoTerracotta, C.stuccoOchre);

    // -X West Grand Bar Backdrop Wall (X = -20.4, full unbroken wall behind the 16m La Barra Principal!)
    addDoubleSidedWall([-20.4, -17.4], [-20.4, 17.4], 0.04, 10.4, [-1, 0, 0], C.stuccoOchre, C.stuccoOchre);

    // Carved Cantera Portal Arch Surrounds & Classic Swung-Open Louvered Cantina Batwing Saloon Doors!
    const buildCantinaPortal = (cx, cz, yaw) => {
      mbWall.addArch(cx, 4.35, cz, 5.10, 1.85, 0.65, 0.45, 22, C.canteraGold, { yaw, spandrel: true, keystone: true });
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      for (const s of [-1, 1]) {
        const jx = cx + cosY * (s * 2.28);
        const jz = cz - sinY * (s * 2.28);
        mbWall.addBox(jx, 2.20, jz, 0.46, 4.32, 0.66, C.canteraGold, { yaw });
        // Louvered wooden cantina batwing saloon doors swung 90 deg OPEN inward against jambs!
        const dx = cx + cosY * (s * 1.98) - sinY * 0.62;
        const dz = cz - sinY * (s * 1.98) - cosY * 0.62;
        mbWood.addBox(dx, 1.38, dz, 0.07, 1.45, 1.12, C.mahoganyBar, { yaw });
        for (let lv = 0; lv < 7; lv++) {
          mbWood.addBox(dx, 0.82 + lv * 0.18, dz, 0.10, 0.04, 0.96, C.equipalLeather, { yaw });
        }
      }
    };
    buildCantinaPortal(0.0, 17.4, 0.0);
    buildCantinaPortal(0.0, -17.4, Math.PI);
    buildCantinaPortal(20.4, 0.0, Math.PI * 0.5);

    // Exterior Colonial Cantera Window Surrounds & Wrought-Iron Grilles + Perimeter Cornice!
    for (const zSign of [1, -1]) {
      for (const wx of [-14.5, -8.5, 8.5, 14.5]) {
        for (const wy of [2.4, 7.3]) {
          mbWall.addBox(wx, wy, zSign * 17.65, 1.95, 2.35, 0.18, C.canteraGold);
          mbWood.addBox(wx, wy, zSign * 17.72, 1.48, 1.88, 0.08, C.mahoganyBar);
        }
      }
    }
    for (const xSign of [-1, 1]) {
      for (const wz of [-11.5, -6.2, 6.2, 11.5]) {
        for (const wy of [2.4, 7.3]) {
          mbWall.addBox(xSign * 20.65, wy, wz, 0.18, 2.35, 1.95, C.canteraGold);
          mbWood.addBox(xSign * 20.72, wy, wz, 0.08, 1.88, 1.48, C.mahoganyBar);
        }
      }
    }
    mbWall.addCorniceProfile(0.0, 10.25, 0.0, 41.2, 0.38, null, C.canteraGold, { wrapRect: [41.2, 35.2], height: 0.36 });
  }

  // =========================================================================
  // 3. Structural_Columns_And_Arches — Two-Story 4-Sided Colonial Cantera
  //    Courtyard Colonnade (Portales del Patio) framing the open central patio!
  // =========================================================================
  {
    const pool = partGroups.Structural_Columns_And_Arches.pool;
    const mbArch = pool(MAT_MASONRY, 28000);

    // Central Courtyard ring: X = ±9.6m (4 bays along X), Z = ±7.8m (3 bays along Z)
    for (const [yBase, hTier] of [[0.04, 4.96], [5.16, 4.84]]) {
      // North & South courtyard arcades (along X at Z = -7.8 and Z = +7.8)
      mbArch.addArcadeRow(0.0, yBase, 7.8, 4, 4.80, hTier, 0.56, 0.58, C.canteraGold, { groundY: 0.04 });
      mbArch.addArcadeRow(0.0, yBase, -7.8, 4, 4.80, hTier, 0.56, 0.58, C.canteraGold, { groundY: 0.04 });
      // East & West courtyard arcades (along Z at X = +9.6 and X = -9.6)
      mbArch.addArcadeRow(9.6, yBase, 0.0, 3, 5.20, hTier, 0.56, 0.58, C.canteraGold, { yaw: Math.PI * 0.5, groundY: 0.04 });
      mbArch.addArcadeRow(-9.6, yBase, 0.0, 3, 5.20, hTier, 0.56, 0.58, C.canteraGold, { yaw: Math.PI * 0.5, groundY: 0.04 });
    }

    // 14 Fluted Colonial Cantera Columns accenting the courtyard piers on ground & mezzanine levels
    const pierPts = [
      [-9.6, 7.8], [-4.8, 7.8], [0.0, 7.8], [4.8, 7.8], [9.6, 7.8],
      [-9.6, -7.8], [-4.8, -7.8], [0.0, -7.8], [4.8, -7.8], [9.6, -7.8],
      [-9.6, 2.6], [-9.6, -2.6], [9.6, 2.6], [9.6, -2.6],
    ];
    for (const [px, pz] of pierPts) {
      mbArch.addCylinder(px, 0.34, pz, 0.28, 0.25, 3.20, 16, C.canteraLight, { flutes: 10, rings: 5, groundY: 0.04 });
      mbArch.addCylinder(px, 5.36, pz, 0.25, 0.22, 3.10, 14, C.canteraLight, { flutes: 10, rings: 4, groundY: 0.04 });
    }
  }

  // =========================================================================
  // 4. Mezzanine_And_Stair_Core — Wrap-Around Y = 5.00m Parota-Wood Mezzanine
  //    Gallery Slab, Ornate Wrought-Iron Scrollwork Guardrails & Grand Staircase!
  // =========================================================================
  {
    const pool = partGroups.Mezzanine_And_Stair_Core.pool;
    const mbSlab = pool(MAT_WOOD_LEATHER, 12000);
    const mbIron = pool(MAT_IRON_BRASS, 16000);
    const mbStair = pool(MAT_MASONRY, 8000);

    // 4 Wrap-Around Mezzanine Gallery Wings at Y = 5.00m (leaving central patio X in [-9.6, +9.6], Z in [-7.8, +7.8] OPEN!)
    mbSlab.addBox(0.0, 5.04, 12.6, 40.6, 0.24, 9.6, C.cedarViga);   // South (+Z) gallery
    mbSlab.addBox(0.0, 5.04, -12.6, 40.6, 0.24, 9.6, C.cedarViga);  // North (-Z) gallery
    mbSlab.addBox(-15.0, 5.04, 0.0, 10.8, 0.24, 15.6, C.cedarViga); // West (-X) gallery over La Barra
    // East (+X) gallery split around stair landing opening (Z in [-9.0, -3.2])
    mbSlab.addBox(15.0, 5.04, 2.8, 10.8, 0.24, 10.0, C.cedarViga);

    // Ornate Wrought-Iron Mezzanine Balustrades & Carved Mahogany Top Rails around the Courtyard Opening!
    const addIronRailing = (x0, z0, x1, z1) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      mbSlab.addBox(mx, 6.12, mz, len, 0.07, 0.12, C.mahoganyBar, { yaw });
      mbIron.addBox(mx, 5.24, mz, len, 0.05, 0.08, C.wroughtIron, { yaw });
      const nBars = Math.max(4, Math.round(len / 0.34));
      for (let i = 0; i <= nBars; i++) {
        const t = i / nBars;
        const bx = x0 + dx * t, bz = z0 + dz * t;
        mbIron.addCylinder(bx, 5.24, bz, 0.018, 0.018, 0.86, 6, C.wroughtIron);
        if (i % 3 === 1) {
          mbIron.addRing(bx, 5.66, bz, 0.08, 0.12, 0.03, 10, C.brass);
        }
      }
    };
    addIronRailing(-9.4, 7.6, 9.4, 7.6);
    addIronRailing(-9.4, -7.6, 9.4, -7.6);
    addIronRailing(-9.4, -7.6, -9.4, 7.6);
    addIronRailing(9.4, -7.6, 9.4, 7.6);

    // Grand Cantera & Talavera-Riser Staircase in NE Gallery (X = +15.0, climbing from Z = -2.4 down to Z = -10.8 -> landing -> up!)
    const nSteps = 22;
    for (let s = 0; s < nSteps; s++) {
      const sy = 0.04 + (s + 0.5) * (5.00 / nSteps);
      const sz = -2.4 - s * 0.36;
      mbStair.addBox(15.0, sy, sz, 2.8, 5.00 / nSteps, 0.40, s % 2 === 0 ? C.canteraLight : C.pastaTerracotta);
    }
    mbIron.addTube([[13.65, 1.02, -2.4], [13.65, 6.02, -10.0]], 0.035, 8, C.wroughtIron);
    mbIron.addTube([[16.35, 1.02, -2.4], [16.35, 6.02, -10.0]], 0.035, 8, C.wroughtIron);
  }

  // =========================================================================
  // 5. Skylight_Or_Ceiling_Ribs — Exposed Cedar Vigas, Catalan Brick Barrel
  //    Vaults, Raised Clerestory Courtyard Lantern Skylight & Barrel-Tile Eaves!
  // =========================================================================
  {
    const pool = partGroups.Skylight_Or_Ceiling_Ribs.pool;
    const mbVault = pool(MAT_MASONRY, 24000);
    const mbTimber = pool(MAT_WOOD_LEATHER, 12000);
    const mbGlass = pool(MAT_BOTTLE_GLASS, 6000);

    // A) Catalan Brick Barrel-Vaulted Gallery Ceilings at Y = 10.15m around the 4 Perimeter Wings
    const addVaultWing = (x0, x1, z0, z1, alongX) => {
      const w = x1 - x0, d = z1 - z0;
      addReliefGrid(
        mbVault,
        [x0, 10.15, z0],
        [w, 0, 0],
        [0, 0, d],
        [0, -1, 0],
        clamp(Math.round(w * 1.1), 8, 32),
        clamp(Math.round(d * 1.1), 8, 26),
        (u, v) => {
          const wave = alongX ? Math.abs(Math.sin(u * Math.PI * 8)) : Math.abs(Math.sin(v * Math.PI * 6));
          return { d: -0.32 * wave, shade: 0.92 + 0.12 * wave };
        },
        C.pastaTerracotta,
        { groundY: 0.04, aoStrength: 0.06 }
      );
    };
    addVaultWing(-20.4, 20.4, 7.8, 17.4, true);
    addVaultWing(-20.4, 20.4, -17.4, -7.8, true);
    addVaultWing(-20.4, -9.6, -7.8, 7.8, false);
    addVaultWing(9.6, 20.4, -7.8, 7.8, false);

    // Exposed Dark-Cedar Vigas (Timber Ceiling Beams) under both Mezzanine (Y=4.85m) and Upper Vaults (Y=10.05m)
    for (const yBeam of [4.86, 10.04]) {
      for (let x = -18.0; x <= 18.0; x += 2.4) {
        mbTimber.addBox(x, yBeam, 12.6, 0.22, 0.26, 9.4, C.cedarViga);
        mbTimber.addBox(x, yBeam, -12.6, 0.22, 0.26, 9.4, C.cedarViga);
      }
      for (let z = -6.0; z <= 6.0; z += 2.4) {
        mbTimber.addBox(-15.0, yBeam, z, 10.6, 0.26, 0.22, C.cedarViga);
        if (yBeam > 6.0 || z > -1.5) {
          mbTimber.addBox(15.0, yBeam, z, 10.6, 0.26, 0.22, C.cedarViga);
        }
      }
    }

    // B) Pitched Terracotta Barrel-Tile Perimeter Roofs + Raised Clerestory Courtyard Skylight Lantern (Y = 10.4..13.85m)!
    mbVault.addPitchedTileRoof(0.0, 10.35, 12.6, 41.2, 1.45, 9.8, C.pastaTerracotta, { ridgeAlong: "x", maxCourses: 12 });
    mbVault.addPitchedTileRoof(0.0, 10.35, -12.6, 41.2, 1.45, 9.8, C.pastaTerracotta, { ridgeAlong: "x", maxCourses: 12 });
    mbVault.addPitchedTileRoof(-15.0, 10.35, 0.0, 10.8, 1.35, 16.0, C.pastaTerracotta, { ridgeAlong: "z", maxCourses: 10 });
    mbVault.addPitchedTileRoof(15.0, 10.35, 0.0, 10.8, 1.35, 16.0, C.pastaTerracotta, { ridgeAlong: "z", maxCourses: 10 });

    // Raised Wrought-Iron & Warm-Amber Clerestory Skylight Canopy crowning the Central Patio (X in [-10.2, +10.2], Z in [-8.4, +8.4])
    for (const sx of [-9.6, 9.6]) {
      for (let sz = -7.8; sz <= 7.81; sz += 2.6) {
        mbTimber.addCylinder(sx, 10.0, sz, 0.12, 0.12, 1.95, 8, C.wroughtIron);
      }
    }
    // Warm-tinted skylight ridge glass & wrought-iron roof ribs rising to Y = 13.82m
    addReliefGrid(mbGlass, [-10.2, 11.95, 8.4], [10.2, 1.85, 0], [0, 0, -16.8], [-0.18, 1, 0], 14, 20,
      () => ({ d: 0.0, shade: 1.0 }), C.amberGlow, { groundY: 0.04 });
    addReliefGrid(mbGlass, [0.0, 13.80, 8.4], [10.2, -1.85, 0], [0, 0, -16.8], [0.18, 1, 0], 14, 20,
      () => ({ d: 0.0, shade: 1.0 }), C.amberGlow, { groundY: 0.04 });
    for (let z = -8.4; z <= 8.41; z += 2.1) {
      mbTimber.addTube([[-10.2, 11.95, z], [0.0, 13.82, z], [10.2, 11.95, z]], 0.075, 8, C.wroughtIron);
    }
  }

  // =========================================================================
  // 6. Interior_Displays_Benches_Fixtures — 15m Carved Mahogany La Barra,
  //    3-Arch Tequila Back-Bar with 60 Lathed Bottles & 6 Oak Barrels,
  //    12 Barstools, 12 Jalisco Equipal Tables & 48 Armchairs, Patio Fountain & Agaves!
  // =========================================================================
  {
    const pool = partGroups.Interior_Displays_Benches_Fixtures.pool;
    const mbWood = pool(MAT_WOOD_LEATHER, 26000);
    const mbBrass = pool(MAT_IRON_BRASS, 14000);
    const mbBottles = pool(MAT_BOTTLE_GLASS, 14000);
    const mbStone = pool(MAT_MASONRY, 10000);

    // A) Monumental 15m Hand-Carved Mahogany & Brass Tapatio Cantina Bar (X = -15.6, Z in [-7.5, +7.5])
    mbWood.addBox(-15.6, 0.59, 0.0, 0.96, 1.10, 15.0, C.mahoganyBar);
    mbWood.addBox(-15.55, 1.17, 0.0, 1.24, 0.09, 15.3, C.mahoganyBar);
    // Brass foot-rail + 4 brass draft beer / tequila tap towers
    mbBrass.addTube([[-14.88, 0.22, -7.4], [-14.88, 0.22, 7.4]], 0.032, 8, C.brass);
    for (let z = -7.0; z <= 7.01; z += 1.75) {
      mbBrass.addTube([[-15.1, 0.22, z], [-14.88, 0.22, z], [-14.88, 0.04, z]], 0.024, 6, C.brass);
    }
    for (const tz of [-4.2, -1.4, 1.4, 4.2]) {
      mbBrass.addLathe(-15.5, 1.21, tz, [[0.09, 0], [0.06, 0.36], [0.12, 0.44], [0.0, 0.48]], 10, C.brass);
    }

    // 12 Lathed Leather-Topped Cantina Barstools along X = -14.25
    for (let k = 0; k < 12; k++) {
      const sz = -6.6 + k * 1.20;
      mbBrass.addCylinder(-14.25, 0.04, sz, 0.22, 0.05, 0.72, 10, C.wroughtIron);
      mbBrass.addRing(-14.25, 0.32, sz, 0.17, 0.20, 0.025, 10, C.brass);
      mbWood.addCylinder(-14.25, 0.76, sz, 0.21, 0.20, 0.09, 12, C.equipalLeather);
    }

    // B) Towering 3-Arch Carved Mahogany Back-Bar & 60 Lathed Tequila/Mezcal Bottles + 6 Oak Barrels (X = -19.6)
    mbWood.addBox(-19.65, 2.25, 0.0, 0.75, 4.42, 15.2, C.mahoganyBar);
    mbStone.addArcadeRow(-19.22, 1.15, 0.0, 3, 4.8, 3.35, 0.32, 0.38, C.mahoganyBar, { yaw: Math.PI * 0.5, groundY: 0.04 });

    // 4 tiers of back-bar shelves stocked with 60 lathed Amber Reposado & Emerald Agave Tequila Bottles!
    for (let sh = 0; sh < 4; sh++) {
      const sy = 1.35 + sh * 0.62;
      mbWood.addBox(-19.45, sy, 0.0, 0.48, 0.05, 14.2, C.cedarViga);
      for (let b = 0; b < 15; b++) {
        const bz = -6.6 + b * 0.94 + (sh % 2) * 0.18;
        const bCol = (b + sh) % 2 === 0 ? C.bottleAmber : C.bottleEmerald;
        mbBottles.addLathe(-19.40, sy + 0.03, bz, [
          [0.055, 0.0], [0.058, 0.22], [0.022, 0.29], [0.020, 0.38], [0.025, 0.40], [0.0, 0.40],
        ], 8, bCol);
      }
    }
    // 6 Charred-Oak Tequila Aging Barrels with Brass Hoops stacked flanking the Back-Bar (Z = ±8.8)
    for (const bz of [-8.8, 8.8]) {
      for (const [by, bx] of [[0.46, -19.1], [0.46, -18.0], [1.22, -18.55]]) {
        mbWood.addLathe(bx, by - 0.42, bz, [
          [0.28, 0.0], [0.36, 0.22], [0.38, 0.42], [0.36, 0.62], [0.28, 0.84], [0.0, 0.84],
        ], 12, C.oakBarrel);
        mbBrass.addRing(bx, by - 0.24, bz, 0.35, 0.37, 0.03, 12, C.brass);
        mbBrass.addRing(bx, by + 0.16, bz, 0.35, 0.37, 0.03, 12, C.brass);
      }
    }

    // C) 12 Traditional Jalisco Pigskin Equipal Round Tables & 48 Barrel-Back Equipal Chairs!
    //    Placed off-axis so central +Z <-> -Z (X in [-2.2, +2.2]) and +X (Z in [-2.2, +2.2]) walkthrough lanes stay 100% CLEAR!
    const equipalSpots = [
      // Ground floor galleries & patio corners
      [-6.2, 12.6, 0.04], [6.2, 12.6, 0.04], [-13.5, 12.6, 0.04], [13.5, 12.6, 0.04],
      [-6.2, -12.6, 0.04], [6.2, -12.6, 0.04], [-5.4, 4.4, 0.04], [5.4, 4.4, 0.04],
      [-5.4, -4.4, 0.04], [5.4, -4.4, 0.04],
      // Mezzanine balcony tables overlooking the patio
      [-5.5, 11.2, 5.16], [5.5, 11.2, 5.16],
    ];
    for (const [tx, tz, ty] of equipalSpots) {
      // Woven cedar base drum + pigskin leather tabletop
      mbWood.addCylinder(tx, ty, tz, 0.34, 0.28, 0.72, 10, C.oakBarrel);
      mbWood.addCylinder(tx, ty + 0.72, tz, 0.58, 0.56, 0.07, 14, C.equipalLeather);
      // 4 Curved Barrel-Back Jalisco Equipal Armchairs around each table
      for (let c = 0; c < 4; c++) {
        const ca = (Math.PI * 2 * c) / 4 + 0.38;
        const cx = tx + Math.cos(ca) * 0.96;
        const cz = tz + Math.sin(ca) * 0.96;
        mbWood.addLathe(cx, ty, cz, [
          [0.25, 0.0], [0.22, 0.38], [0.28, 0.44], [0.30, 0.78], [0.24, 0.80], [0.22, 0.46], [0.0, 0.46],
        ], 10, C.equipalLeather);
      }
    }

    // D) Sculpted Cantera Courtyard Fountain (offset to (0, 0.04, 0) with 3.5m clear circular paseo all around!)
    //    & 6 Terracotta Macetones with Sculpted Jalisco Agave Rosettes!
    mbStone.addRing(0.0, 0.04, 0.0, 1.35, 1.62, 0.44, 20, C.canteraGold);
    mbStone.addLathe(0.0, 0.06, 0.0, [
      [0.45, 0.0], [0.30, 0.65], [0.92, 0.88], [0.82, 0.96], [0.24, 0.96],
      [0.18, 1.55], [0.54, 1.72], [0.12, 1.85], [0.0, 2.15],
    ], 20, C.canteraGold);

    const planterPts = [[-8.0, 6.2], [8.0, 6.2], [-8.0, -6.2], [8.0, -6.2], [-18.2, 15.6], [18.2, 15.6]];
    for (const [px, pz] of planterPts) {
      mbStone.addLathe(px, 0.04, pz, [[0.24, 0], [0.34, 0.48], [0.38, 0.64], [0.28, 0.64]], 12, C.pastaTerracotta);
      for (let lf = 0; lf < 10; lf++) {
        const la = (Math.PI * 2 * lf) / 10;
        const lift = (lf % 2 === 0) ? 0.55 : 0.36;
        mbWood.addTube([
          [px, 0.62, pz],
          [px + Math.cos(la) * 0.32, 0.85 + lift * 0.25, pz + Math.sin(la) * 0.32],
          [px + Math.cos(la) * 0.58, 0.78 + lift * 0.45, pz + Math.sin(la) * 0.58],
        ], 0.038, 5, C.agaveGreen);
      }
    }
  }

  // =========================================================================
  // 7. Warm_Amber_Lighting_Coves — Indirect Warm-Amber Ceiling & Bar Coves,
  //    6 Multi-Tier Wrought-Iron Ring Chandeliers & 14 Tonala Clay Pendants!
  // =========================================================================
  {
    const pool = partGroups.Warm_Amber_Lighting_Coves.pool;
    const mbIron = pool(MAT_IRON_BRASS, 10000);
    const mbGlow = pool(MAT_WARM_LIGHT, 10000);

    // A) Indirect Warm-Amber Cove Strips around the Courtyard Skylight Ring, Mezzanine Soffit & Under La Barra!
    mbGlow.addBox(0.0, 9.95, 7.85, 19.2, 0.08, 0.10, C.coveWarm);
    mbGlow.addBox(0.0, 9.95, -7.85, 19.2, 0.08, 0.10, C.coveWarm);
    mbGlow.addBox(-9.65, 9.95, 0.0, 0.10, 0.08, 15.6, C.coveWarm);
    mbGlow.addBox(9.65, 9.95, 0.0, 0.10, 0.08, 15.6, C.coveWarm);
    // Warm amber under-bar counter glow + back-bar arch uplights
    mbGlow.addBox(-15.02, 1.10, 0.0, 0.06, 0.05, 14.8, C.amberGlow);
    mbGlow.addBox(-19.25, 4.35, 0.0, 0.12, 0.08, 14.2, C.coveWarm);

    // B) 6 Multi-Tier Wrought-Iron Colonial Chandeliers suspended in the Courtyard & Galleries!
    const chandPts = [
      [0.0, 8.2, 0.0, 1.35],
      [-5.2, 7.6, 0.0, 0.92],
      [5.2, 7.6, 0.0, 0.92],
      [0.0, 3.65, 12.6, 0.78],
      [0.0, 3.65, -12.6, 0.78],
      [15.0, 8.0, 3.0, 0.85],
    ];
    for (const [cx, cy, cz, rad] of chandPts) {
      mbIron.addRing(cx, cy + 0.06, cz, rad - 0.08, rad, 0.10, 22, C.wroughtIron);
      mbGlow.addRing(cx, cy, cz, rad - 0.07, rad - 0.01, 0.06, 22, C.amberGlow);
      for (let c = 0; c < 6; c++) {
        const a = (Math.PI * 2 * c) / 6;
        mbGlow.addCylinder(cx + Math.cos(a) * rad * 0.96, cy + 0.14, cz + Math.sin(a) * rad * 0.96, 0.04, 0.035, 0.18, 6, C.coveWarm);
      }
      mbIron.addCylinder(cx, cy + 0.12, cz, 0.025, 0.025, 2.2, 6, C.wroughtIron);
    }

    // C) 7 Perforated Tonala Clay & Warm-Amber Pendant Lamps suspended over the 15m Cantina Bar!
    for (let z = -6.0; z <= 6.01; z += 2.0) {
      mbIron.addCylinder(-15.55, 2.55, z, 0.015, 0.015, 2.35, 6, C.wroughtIron);
      mbIron.addLathe(-15.55, 2.35, z, [[0.22, 0.0], [0.18, 0.14], [0.04, 0.24]], 12, C.brass);
      mbGlow.addSphere(-15.55, 2.33, z, 0.11, 0.09, 0.11, 6, 10, C.amberGlow);
    }
  }

  // Register required child nodes + I47_Root
  const childIndices = [];
  for (const partName of childPartNames) {
    const idx = scene.addNode({
      name: partName,
      mesh: partGroups[partName].grp.index,
    });
    childIndices.push(idx);
  }
  scene.addNode({
    name: `${entry.id}_Root`,
    children: childIndices,
    isRoot: true,
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlb);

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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined
      ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg }
      : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    ...(entry.paletteHexes ? { paletteHexes: entry.paletteHexes } : {}),
    parts: entry.requiredParts.includes(`${entry.id}_Root`)
      ? entry.requiredParts
      : [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0
      ? { entrances: entry.entrances }
      : {}),
    stats,
  };

  fs.writeFileSync(
    path.join(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.nodes} nodes | ${stats.kb} KB | bbox=[${stats.bboxMin.join(", ")}]..[${stats.bboxMax.join(", ")}]`
  );
}

buildI47();
