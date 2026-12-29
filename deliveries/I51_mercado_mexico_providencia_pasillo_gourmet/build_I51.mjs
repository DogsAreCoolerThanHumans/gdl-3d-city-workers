#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I51
 * Mercado Mexico Providencia Pasillo Gourmet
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
const SHARD_ID = "I51";
const BUILDER_NAME = "build_I51.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Mexico";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

function buildI51() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I51_Mercado_Mexico_Providencia_Pasillo_Gourmet");

  // Warm Zero-Blue Providencia Gourmet Market Hall PBR Materials
  const matFloor = scene.addMaterial("Terrazzo_Travertino_Mercado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matWalls = scene.addMaterial("Caliza_Muros_Mercado_Mexico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matParota = scene.addMaterial("Parota_Carpinteria_Gourmet", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.52,
    doubleSided: true,
  });
  const matSteel = scene.addMaterial("Acero_Oscuro_Bronce_Mercado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Skylight_Ambar", {
    baseColorFactor: [0.46, 0.37, 0.26, 0.72],
    metallicFactor: 0.16,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matPlants = scene.addMaterial("Jardineras_Olivo_Ficus", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAmberCove = scene.addMaterial("Cove_OLED_Ambar_Mercado", {
    baseColorFactor: [1.0, 0.90, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.62, 0.16],
    doubleSided: true,
  });

  // Palette derived verbatim from WORK_QUEUE.json (#EAE1D2 #C8B398 #8A5A3B #46423D #2D6A4F #FFB74D)
  const colCream = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colSandDeep = hexToLinear("#A99072");
  const colTerracotta = hexToLinear("#8A5A3B");
  const colClayWarm = hexToLinear("#AE6B42");
  const colParota = hexToLinear("#6C4226");
  const colParotaLit = hexToLinear("#96613A");
  const colCharcoal = hexToLinear("#46423D");
  const colIronDark = hexToLinear("#262320");
  const colBronze = hexToLinear("#A57442");
  const colJade = hexToLinear("#2D6A4F");
  const colSage = hexToLinear("#4D7F5D");
  const colFoliage = hexToLinear("#3F704B");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Exact Spatial Layout matching dimensionsM 44 x 14 x 38:
  //   Outer apron: X in [-22.0, +22.0] (44.0m), Z in [-19.0, +19.0] (38.0m), minY = 0.0000m
  //   Building shell: X in [-19.0, +19.0] (38.0m), Z in [-15.5, +15.5] (31.0m)
  //   4 Unobstructed Open Portals (zero blocking geometry!):
  //     +Z entrance_main: X in [-3.0, +3.0] (6.0m wide) x Y in [0.028, 4.84] (4.81m tall)
  //     -Z rear portal:   X in [-2.6, +2.6] (5.2m wide) x Y in [0.028, 4.44] (4.41m tall)
  //     -X west portal:   Z in [-2.2, +2.2] (4.4m wide) x Y in [0.028, 4.24] (4.21m tall)
  //     +X east portal:   Z in [-2.2, +2.2] (4.4m wide) x Y in [0.028, 4.24] (4.21m tall)
  //   Clear Central Cross-Axial Pasillo: X in [-3.4, +3.4] N-S & Z in [-3.2, +3.2] E-W!
  //   Mezzanine Dining Galleries: Y = 4.90m (West X: -18.6..-6.9, East X: +6.9..+18.6, Rear bridge Z: -15.1..-9.2)
  //   Vaulted Skylight Monitor: peak Y = 13.55m (<= 14.0m)

  const nodeMap = new Map();
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (Smooth Level Terrazzo Y=0.0 Slab + Exterior Apron + 0.16m Planter Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matFloor, "i51_floor_slab_y0");
    const poolStone = createPrimPool(grp, matWalls, "i51_exterior_curbs");
    const poolGlow = createPrimPool(grp, matAmberCove, "i51_tactile_entry");

    // Continuous full-parcel ground pad anchored cleanly at Y = 0.0000..0.022m
    poolFloor.get(64).addBox(0, 0.011, 0, 44.0, 0.022, 38.0, colCharcoal, { groundY: 0.0 });

    // Exterior Av. Mexico plaza pavers surrounding the market hall (level flush approach)
    addParametricPatch(
      poolStone,
      56,
      10,
      (u, v) => [-22.0 + u * 44.0, 0.024, 15.5 + v * 3.5],
      (u, v) => ((Math.floor(u * 28) + Math.floor(v * 5)) % 2 === 0 ? colSand : colCream),
      { groundY: 0.0, uvScaleU: 22, uvScaleV: 1.8 }
    );
    addParametricPatch(
      poolStone,
      56,
      10,
      (u, v) => [-22.0 + u * 44.0, 0.024, -19.0 + v * 3.5],
      (u, v) => ((Math.floor(u * 28) + Math.floor(v * 5)) % 2 === 0 ? colSand : colSandDeep),
      { groundY: 0.0, uvScaleU: 22, uvScaleV: 1.8 }
    );

    // Interior polished Providencia terrazzo floor slab (top Y = 0.032m, rich mosaic pattern!)
    addParametricPatch(
      poolFloor,
      56,
      46,
      (u, v) => [-19.0 + u * 38.0, 0.032, -15.5 + v * 31.0],
      (u, v, p) => {
        const x = p[0];
        const z = p[2];
        // Clear jade/terracotta border framing the central walkable pasillo
        if (Math.abs(Math.abs(x) - 3.3) < 0.35 || Math.abs(Math.abs(z) - 3.1) < 0.35) {
          return colTerracotta;
        }
        if (Math.abs(x) < 3.1 || Math.abs(z) < 2.9) {
          return (Math.floor((x + 20) * 0.8) + Math.floor((z + 16) * 0.8)) % 2 === 0 ? colCream : colSand;
        }
        return (Math.floor((x + 20) * 0.5) + Math.floor((z + 16) * 0.5)) % 2 === 0 ? colSand : colCream;
      },
      { groundY: 0.0, uvScaleU: 19, uvScaleV: 15.5 }
    );

    // Subtle brass inlay strips lining central pasillo edges
    const mbSt = poolStone.get(600);
    for (const s of [-1, 1]) {
      mbSt.addBox(s * 3.45, 0.033, 0, 0.14, 0.006, 30.8, colBronze, { groundY: 0.0 });
      mbSt.addBox(0, 0.033, s * 3.25, 37.8, 0.006, 0.14, colBronze, { groundY: 0.0 });
    }

    // Raised 0.16m exterior stone planter curbs flanking (NOT blocking!) the Av. Mexico entry apron
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 10.5, 0.08, 17.15, 11.4, 0.16, 2.0, colSandDeep, { groundY: 0.0 });
      mbSt.addBox(sx * 10.5, 0.17, 17.15, 11.6, 0.04, 2.14, colCream, { groundY: 0.1 });
      // Tactile corner bump strips near walkway flanks
      mbSt.addBox(sx * 20.6, 0.08, 0.0, 2.0, 0.16, 24.0, colSandDeep, { groundY: 0.0 });
    }
    // Amber tactile warning pad + truncated domes at Av. Mexico threshold edge
    const mbTc = poolGlow.get(1600);
    mbTc.addBox(0.0, 0.032, 17.4, 5.2, 0.014, 0.62, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    for (let ix = -9; ix <= 9; ix++) {
      for (const iz of [-0.16, 0.16]) {
        mbTc.addCylinder(ix * 0.25, 0.039, 17.4 + iz, 0.032, 0.022, 0.018, 6, colOrange, { groundY: 0.03, capBottom: false });
      }
    }
    // Center octagonal terrazzo medallion at nave crossing (0, 0)
    mbSt.addRing(0, 0.033, 0, 1.85, 2.35, 0.008, 12, colJade, { groundY: 0.0, phase: Math.PI / 12 });
    mbSt.addRing(0, 0.034, 0, 0.90, 1.45, 0.008, 12, colTerracotta, { groundY: 0.0, phase: Math.PI / 12 });

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals (4 Truly Hollow Open Portals + Arched Window Bays)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matWalls, "i51_perim_walls");
    const poolWood = createPrimPool(grp, matParota, "i51_perim_wood");
    const poolSteel = createPrimPool(grp, matSteel, "i51_perim_steel");
    const poolGlass = createPrimPool(grp, matGlass, "i51_perim_glass");

    const mbW = poolWall.get(16000);
    const mbWd = poolWood.get(4000);
    const mbS = poolSteel.get(6000);
    const mbG = poolGlass.get(4000);

    const wallH = 9.80;
    const tWall = 0.56;

    const addWindowBay = (wx, wz, nx, nz, w = 2.8, hBot = 1.6, hWin = 6.2) => {
      const yaw = Math.atan2(nx, nz);
      mbG.addBox(wx, hBot + hWin * 0.5, wz, w - 0.16, hWin - 0.16, 0.08, colAmber, { yaw, groundY: hBot });
      // Mullion grid
      mbS.addBox(wx, hBot + hWin * 0.5, wz, 0.08, hWin, 0.16, colIronDark, { yaw, groundY: hBot });
      for (const frac of [0.25, 0.50, 0.75]) {
        mbS.addBox(wx, hBot + hWin * frac, wz, w, 0.07, 0.16, colIronDark, { yaw, groundY: hBot });
      }
      // Stone sill + decorative sculpted arch surround & keystone
      mbW.addBox(wx + nx * 0.14, hBot, wz + nz * 0.14, w + 0.28, 0.24, 0.76, colCream, { yaw, groundY: hBot });
      mbW.addArch(wx + nx * 0.08, hBot + hWin - 1.2, wz + nz * 0.08, w + 0.26, 1.55, 0.74, 0.24, 12, colSandDeep, {
        yaw,
        keystone: true,
        spandrel: false,
        groundY: hBot + hWin - 1.2,
      });
    };

    // --- +Z Front Wall (Z = +15.22) STRICTLY SPLIT around entrance_main X in [-3.0, +3.0], Y in [0, 4.84]! ---
    mbW.addBox(-11.0, wallH * 0.5, 15.22, 16.0, wallH, tWall, colCream, { groundY: 0.0 });
    mbW.addBox(11.0, wallH * 0.5, 15.22, 16.0, wallH, tWall, colCream, { groundY: 0.0 });
    // Upper transom wall strictly ABOVE Y = 4.84m!
    mbW.addBox(0.0, 4.84 + (wallH - 4.84) * 0.5, 15.22, 6.0, wallH - 4.84, tWall, colSand, { groundY: 4.84 });
    // Clerestory arched glazed transom over entrance
    mbG.addBox(0.0, 7.20, 15.22, 5.2, 3.0, 0.10, colAmber, { groundY: 5.5 });
    for (const mx of [-1.7, 0.0, 1.7]) {
      mbS.addBox(mx, 7.20, 15.22, 0.08, 3.1, 0.20, colIronDark, { groundY: 5.5 });
    }
    // Exterior brick/terracotta wainscot on flanking front bays only (clear of X in [-3, +3]!)
    mbWd.addBox(-11.0, 0.90, 15.54, 15.8, 1.74, 0.14, colTerracotta, { groundY: 0.0 });
    mbWd.addBox(11.0, 0.90, 15.54, 15.8, 1.74, 0.14, colTerracotta, { groundY: 0.0 });
    for (const wx of [-15.2, -10.6, -6.2, 6.2, 10.6, 15.2]) {
      addWindowBay(wx, 15.22, 0, 1, 2.8, 2.0, 5.8);
    }

    // --- -Z Rear Wall (Z = -15.22) STRICTLY SPLIT around rear portal X in [-2.6, +2.6], Y in [0, 4.44]! ---
    mbW.addBox(-10.8, wallH * 0.5, -15.22, 16.4, wallH, tWall, colCream, { groundY: 0.0 });
    mbW.addBox(10.8, wallH * 0.5, -15.22, 16.4, wallH, tWall, colCream, { groundY: 0.0 });
    mbW.addBox(0.0, 4.44 + (wallH - 4.44) * 0.5, -15.22, 5.2, wallH - 4.44, tWall, colSand, { groundY: 4.44 });
    mbS.addArch(0.0, 0.03, -15.22, 6.0, 4.9, 0.68, 0.40, 16, colIronDark, { keystone: true, spandrel: true, groundY: 0.0 });
    for (const wx of [-14.8, -10.2, 10.2, 14.8]) {
      addWindowBay(wx, -15.22, 0, -1, 2.8, 2.0, 5.8);
    }

    // --- -X West & +X East Perimeter Walls (X = ±18.72) STRICTLY SPLIT around side portals Z in [-2.2, +2.2], Y in [0, 4.24]! ---
    for (const s of [-1, 1]) {
      const fx = s * 18.72;
      mbW.addBox(fx, wallH * 0.5, -8.85, tWall, wallH, 13.3, colCream, { groundY: 0.0 });
      mbW.addBox(fx, wallH * 0.5, 8.85, tWall, wallH, 13.3, colCream, { groundY: 0.0 });
      mbW.addBox(fx, 4.24 + (wallH - 4.24) * 0.5, 0.0, tWall, wallH - 4.24, 4.4, colSand, { groundY: 4.24 });
      mbS.addArch(fx, 0.03, 0.0, 5.2, 4.7, 0.68, 0.40, 16, colIronDark, {
        yaw: Math.PI * 0.5,
        keystone: true,
        spandrel: true,
        groundY: 0.0,
      });
      mbWd.addBox(fx + s * 0.30, 0.90, -8.85, 0.14, 1.74, 13.1, colTerracotta, { groundY: 0.0 });
      mbWd.addBox(fx + s * 0.30, 0.90, 8.85, 0.14, 1.74, 13.1, colTerracotta, { groundY: 0.0 });
      for (const wz of [-11.5, -6.5, 6.5, 11.5]) {
        addWindowBay(fx, wz, s, 0, 2.8, 2.0, 5.8);
      }
    }

    // Perimeter exterior roofline cornice wrap (crown at Y = 10.2m)
    mbW.addCorniceProfile(0.0, wallH - 0.1, 0.0, 0, 0.48, null, colSandDeep, {
      wrapRect: [38.0, 31.0],
      height: 0.48,
      groundY: wallH,
    });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Grand +Z Av. Mexico Market Portal Frame, Marquee & Entry Vestibule)
  //    Clear walkable opening: X in [-3.0, +3.0] (6.0m wide >= 2.8m) x Y in [0.03, 4.84] (4.81m tall >= 3.4m)
  //    Hollow pasillo depth: Z = +15.5 -> -15.5 (31.0m >= 4.8m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matWalls, "i51_entry_stone");
    const poolWood = createPrimPool(grp, matParota, "i51_entry_parota");
    const poolSteel = createPrimPool(grp, matSteel, "i51_entry_steel");
    const poolGlass = createPrimPool(grp, matGlass, "i51_entry_glass");
    const poolGlow = createPrimPool(grp, matAmberCove, "i51_entry_glow");

    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3000);
    const mbSl = poolSteel.get(4000);
    const mbGl = poolGlass.get(1600);
    const mbCw = poolGlow.get(2000);

    const fz = 15.50;
    // Flush threshold mosaic welcoming rug from exterior to interior vestibule
    mbSt.addBox(0.0, 0.036, fz - 1.2, 6.20, 0.010, 4.6, colJade, { groundY: 0.0 });
    mbSt.addBox(0.0, 0.038, fz - 1.2, 5.40, 0.010, 3.8, colCream, { groundY: 0.0 });

    // Paired sculpted travertine & dark-bronze pilasters framing the 6.0m clear aperture
    for (const s of [-1, 1]) {
      const px = s * 3.38;
      mbSt.addBox(px, 0.50, fz + 0.16, 0.88, 0.96, 1.04, colSandDeep, { groundY: 0.0 });
      mbSt.addCylinder(px, 0.98, fz + 0.24, 0.34, 0.30, 4.02, 20, colCream, {
        flutes: 14,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.9,
      });
      mbSl.addRing(px, 0.98, fz + 0.24, 0.33, 0.39, 0.18, 18, colBronze, { groundY: 0.9 });
      mbSl.addBox(px, 5.02, fz + 0.16, 0.92, 0.22, 1.06, colIronDark, { groundY: 4.8 });

      // Pinned-open bronze-and-glass bi-fold entry doors parked flush along interior vestibule jambs (X = ±2.90)
      mbGl.addBox(s * 2.86, 2.38, fz - 1.25, 0.08, 4.62, 1.85, colAmber, { groundY: 0.03 });
      mbSl.addBox(s * 2.86, 2.38, fz - 2.16, 0.12, 4.66, 0.12, colIronDark, { groundY: 0.03 });
      mbSl.addCylinder(s * 2.74, 1.15, fz - 1.92, 0.025, 0.025, 1.40, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Steel & Parota Gourmet Market Marquee Canopy strictly ABOVE Y = 4.92m!
    mbSl.addBox(0.0, 5.14, fz + 1.45, 7.90, 0.32, 3.00, colIronDark, { groundY: 4.9 });
    mbWd.addBox(0.0, 5.34, fz + 1.45, 8.10, 0.12, 3.12, colParota, { groundY: 5.1 });
    for (let s = -14; s <= 14; s++) {
      mbWd.addBox(s * 0.27, 4.94, fz + 1.45, 0.11, 0.08, 2.76, colParotaLit, { groundY: 4.9 });
    }
    // Diagonal tension rods anchoring marquee up to front facade wall
    for (const s of [-1, 1]) {
      mbSl.addTube([[s * 3.4, 5.38, fz + 2.55], [s * 3.4, 7.60, fz + 0.04]], 0.035, 8, colBronze, { groundY: 5.3 });
    }
    // Illuminated warm amber marquee fascia sign ("MERCADO MEXICO")
    mbSl.addBox(0.0, 5.72, fz + 2.88, 5.80, 0.62, 0.16, colJade, { groundY: 5.3 });
    mbCw.addBox(0.0, 5.72, fz + 2.98, 5.20, 0.36, 0.04, colAmber, { groundY: 5.4, aoStrength: 0.02 });

    // Interior entry vestibule timber soffit & hanging brass halo ring chandeliers (Z = 15.2 -> 9.6)
    mbWd.addBox(0.0, 5.18, fz - 2.90, 6.80, 0.22, 5.40, colParota, { groundY: 5.0 });
    for (const vz of [13.2, 10.6]) {
      mbSl.addCylinder(0.0, 4.46, vz, 0.028, 0.028, 0.72, 8, colBronze, { groundY: 4.4 });
      mbCw.addRing(0.0, 4.40, vz, 0.85, 0.96, 0.07, 26, colAmber, { groundY: 4.3, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (Twin Nave Colonnades + Colonial-Industrial Arches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolStone = createPrimPool(grp, matWalls, "i51_cols_cantera");
    const poolSteel = createPrimPool(grp, matSteel, "i51_cols_steel");

    const mbSt = poolStone.get(16000);
    const mbSl = poolSteel.get(10000);

    // 2 Grand interior colonnades flanking the central 6.8m-wide pasillo at X = ±6.8m
    // Columns at Z = -12.0, -6.0, +6.0, +12.0 — leaving cross-aisle Z in [-3.2, +3.2] completely open!
    const colZ = [-12.0, -6.0, 0.0, 6.0, 12.0];
    for (const s of [-1, 1]) {
      const cx = s * 6.8;
      for (const cz of colZ) {
        if (Math.abs(cz) < 0.5) continue;
        mbSt.addBox(cx, 0.42, cz, 0.86, 0.84, 0.86, colSandDeep, { groundY: 0.0 });
        mbSl.addRing(cx, 0.84, cz, 0.34, 0.42, 0.24, 18, colIronDark, { groundY: 0.8 });
        mbSt.addCylinder(cx, 0.84, cz, 0.34, 0.31, 8.80, 20, colCream, {
          flutes: 16,
          fluteDepth: 0.068,
          rings: 4,
          groundY: 0.8,
        });
        mbSl.addRing(cx, 4.74, cz, 0.32, 0.44, 0.14, 18, colBronze, { groundY: 4.7 });
        mbSl.addBox(cx, 4.92, cz, 0.88, 0.24, 0.88, colBronze, { groundY: 4.8 });
        mbSl.addRing(cx, 9.48, cz, 0.30, 0.44, 0.18, 18, colBronze, { groundY: 9.4 });
        mbSt.addBox(cx, 9.68, cz, 0.96, 0.28, 0.96, colSandDeep, { groundY: 9.5 });
      }
      // Graceful semicircular arches spanning longitudinal bays along X = ±6.8m (both ground & upper gallery!)
      for (const [zA, zB] of [[-12.0, -6.0], [-6.0, 6.0], [6.0, 12.0]]) {
        const zc = (zA + zB) * 0.5;
        const bw = zB - zA;
        if (bw <= 6.5) {
          mbSt.addArch(cx, 2.20, zc, bw, 2.85, 0.54, 0.38, 16, colSand, {
            yaw: Math.PI * 0.5,
            keystone: true,
            spandrel: false,
            groundY: 2.2,
          });
          mbSl.addArch(cx, 6.30, zc, bw, 3.25, 0.42, 0.28, 18, colIronDark, {
            yaw: Math.PI * 0.5,
            spandrel: false,
            groundY: 6.3,
          });
        } else {
          // Grand wide central crossing arch spanning Z in [-6.0, +6.0] (12.0m clear span!)
          mbSt.addArch(cx, 5.20, 0.0, bw, 4.55, 0.58, 0.44, 22, colSand, {
            yaw: Math.PI * 0.5,
            keystone: true,
            spandrel: false,
            groundY: 5.2,
          });
        }
      }
    }

    // Perimeter interior pilaster columns along West/East walls
    for (const s of [-1, 1]) {
      for (const pz of [-12.0, -6.0, 6.0, 12.0]) {
        mbSt.addBox(s * 18.28, 4.90, pz, 0.46, 9.70, 0.62, colSand, { groundY: 0.0 });
        mbSl.addRing(s * 18.08, 4.92, pz, 0.14, 0.26, 0.14, 12, colBronze, { groundY: 4.8 });
      }
    }

    // Transverse nave arch portals framing the central gourmet pasillo (at Z = ±6.0, ±12.0)
    for (const tz of [-12.0, -6.0, 6.0, 12.0]) {
      mbSl.addArch(0.0, 5.25, tz, 13.6, 5.10, 0.44, 0.32, 24, colIronDark, {
        spandrel: false,
        groundY: 5.2,
      });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (U-Shaped Dining Mezzanine at Y=4.9m + Twin Open Staircases + Bistro Tables)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matParota, "i51_mezz_slabs");
    const poolSteel = createPrimPool(grp, matSteel, "i51_mezz_steel");
    const poolGlass = createPrimPool(grp, matGlass, "i51_mezz_guardrails");
    const poolStone = createPrimPool(grp, matWalls, "i51_mezz_tables");

    const mbWd = poolSlab.get(8000);
    const mbSl = poolSteel.get(12000);
    const mbGl = poolGlass.get(3000);
    const mbSt = poolStone.get(6000);

    const my = 4.90;
    // West & East mezzanine galleries (X in [-18.45, -6.9] and [+6.9, +18.45], Z in [-14.95, +14.95])
    for (const s of [-1, 1]) {
      const mx = s * 12.68;
      mbWd.addBox(mx, my, 0.0, 11.54, 0.28, 29.9, colParota, { groundY: my - 0.2 });
      // Fascia steel beam edge
      mbSl.addBox(s * 6.94, my - 0.02, 0.0, 0.22, 0.36, 29.9, colIronDark, { groundY: my - 0.3 });

      // Glass & dark-steel mezzanine guardrail with fine wrought-iron balusters (split around stair landing Z in [-10.0, -7.8])
      for (const [z0, z1] of [[-14.8, -10.2], [-7.8, 14.8]]) {
        const zl = z1 - z0;
        const zc = (z0 + z1) * 0.5;
        mbGl.addBox(s * 7.06, my + 0.62, zc, 0.06, 0.96, zl - 0.1, colAmber, { groundY: my });
        mbWd.addBox(s * 7.06, my + 1.12, zc, 0.12, 0.07, zl, colParotaLit, { groundY: my + 1.0 });
        mbSl.addTube([[s * 7.06, my + 1.08, z0], [s * 7.06, my + 1.08, z1]], 0.026, 6, colBronze, { groundY: my + 1.0 });
        const balusters = Math.max(4, Math.round(zl / 0.58));
        for (let i = 0; i <= balusters; i++) {
          const pz = z0 + (i / balusters) * zl;
          const r = i % 4 === 0 ? 0.026 : 0.014;
          mbSl.addCylinder(s * 7.06, my + 0.12, pz, r, r, 0.98, 6, i % 4 === 0 ? colIronDark : colBronze, { groundY: my });
        }
      }

      // Open Architectural Steel-and-Parota Staircase from Y=0.032 to Y=4.90m (rising along -Z -> +Z at X = ±9.8m)
      const stX = s * 9.8;
      const steps = 20;
      const zStart = -3.8;
      const zEnd = -9.6;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sy = 0.032 + t * (my - 0.032);
        const sz = zStart + t * (zEnd - zStart);
        mbWd.addBox(stX, sy, sz, 1.48, 0.07, 0.34, colParotaLit, { groundY: sy - 0.05 });
        for (const sx of [-0.74, 0.74]) {
          mbSl.addCylinder(stX + sx, sy, sz, 0.014, 0.014, 0.98, 6, colBronze, { groundY: sy });
        }
      }
      // Twin diagonal steel stair stringers & handrail tubes
      for (const sx of [-0.74, 0.74]) {
        mbSl.addTube([[stX + sx, 0.08, zStart], [stX + sx, my - 0.06, zEnd]], 0.065, 8, colIronDark, { groundY: 0.0 });
        mbSl.addTube([[stX + sx, 1.02, zStart], [stX + sx, my + 1.02, zEnd]], 0.028, 8, colBronze, { groundY: 1.0 });
      }

      // Mezzanine dining bistro tables & chairs with sculpted backrests along gallery edge
      for (const tz of [-12.0, -4.0, 2.0, 7.5, 12.2]) {
        const tx = s * 10.6;
        mbSt.addCylinder(tx, my + 0.14, tz, 0.24, 0.06, 0.05, 12, colIronDark, { groundY: my });
        mbSt.addCylinder(tx, my + 0.18, tz, 0.055, 0.055, 0.70, 8, colIronDark, { groundY: my });
        mbSt.addCylinder(tx, my + 0.88, tz, 0.56, 0.56, 0.05, 18, colCream, { groundY: my + 0.8 });
        for (const cz of [-0.80, 0.80]) {
          const dir = cz > 0 ? 1 : -1;
          mbWd.addBox(tx, my + 0.58, tz + cz, 0.42, 0.05, 0.42, colParotaLit, { groundY: my + 0.5 });
          mbWd.addBox(tx, my + 0.86, tz + cz + dir * 0.18, 0.42, 0.34, 0.05, colParota, { groundY: my + 0.7 });
          mbSl.addCylinder(tx, my + 0.14, tz + cz, 0.18, 0.04, 0.44, 8, colIronDark, { groundY: my });
        }
      }
    }

    // Rear Mezzanine Cross-Bridge spanning X in [-6.9, +6.9], Z in [-14.95, -10.8] strictly ABOVE Y=4.90m!
    mbWd.addBox(0.0, my, -12.88, 13.8, 0.28, 4.14, colParota, { groundY: my - 0.2 });
    mbSl.addBox(0.0, my - 0.02, -10.82, 13.8, 0.36, 0.22, colIronDark, { groundY: my - 0.3 });
    mbGl.addBox(0.0, my + 0.62, -10.88, 13.6, 0.96, 0.06, colAmber, { groundY: my });
    mbWd.addBox(0.0, my + 1.12, -10.88, 13.7, 0.07, 0.12, colParotaLit, { groundY: my + 1.0 });
    for (let bx = -6.5; bx <= 6.5; bx += 0.65) {
      mbSl.addCylinder(bx, my + 0.12, -10.88, 0.015, 0.015, 0.98, 6, colBronze, { groundY: my });
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Steel Arched Trusses, Coffered Parota Side Ceilings & Skylight Monitor)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolSteel = createPrimPool(grp, matSteel, "i51_roof_trusses");
    const poolWood = createPrimPool(grp, matParota, "i51_coffered_ceilings");
    const poolGlass = createPrimPool(grp, matGlass, "i51_skylight_glazing");
    const poolStone = createPrimPool(grp, matWalls, "i51_roof_mep");

    const mbSl = poolSteel.get(12000);
    const mbWd = poolWood.get(8000);
    const mbGl = poolGlass.get(3000);
    const mbSt = poolStone.get(2000);

    // Side bay flat insulated roof slabs with exposed coffered parota ceiling beams (|X| in [6.8, 19.0])
    for (const s of [-1, 1]) {
      mbWd.addBox(s * 12.9, 9.74, 0.0, 12.2, 0.28, 31.0, colParota, { groundY: 9.6 });
      mbSt.addBox(s * 12.9, 9.96, 0.0, 12.2, 0.18, 31.0, colSand, { groundY: 9.8 });
      for (let bz = -13.5; bz <= 13.5; bz += 2.25) {
        mbWd.addBox(s * 12.9, 9.48, bz, 11.8, 0.34, 0.28, colParotaLit, { groundY: 9.2 });
      }
      for (const lx of [9.6, 12.9, 16.2]) {
        mbWd.addBox(s * lx, 9.52, 0.0, 0.22, 0.24, 30.6, colParota, { groundY: 9.2 });
      }
      // Subtle rooftop screened HVAC boxes & copper parapet flashing
      mbSt.addBox(s * 14.5, 10.50, -6.5, 2.2, 0.90, 1.6, colCream, { groundY: 10.0 });
      mbSl.addRing(s * 14.5, 10.96, -6.5, 0.28, 0.54, 0.08, 16, colIronDark, { groundY: 10.9 });
      mbSt.addBox(s * 14.5, 10.50, 6.5, 2.2, 0.90, 1.6, colCream, { groundY: 10.0 });
      mbSl.addRing(s * 14.5, 10.96, 6.5, 0.28, 0.54, 0.08, 16, colIronDark, { groundY: 10.9 });
    }

    // Soaring Central Skylight Monitor (X in [-7.2, +7.2], rising from Y=10.0m to ridge Y=13.55m <= 14m!)
    const ridgeH = 2.90;
    const baseRy = 10.45;
    mbSl.addBox(-7.1, 10.12, 0.0, 0.42, 0.72, 31.0, colIronDark, { groundY: 9.8 });
    mbSl.addBox(7.1, 10.12, 0.0, 0.42, 0.72, 31.0, colIronDark, { groundY: 9.8 });

    // Pitched amber translucent skylight roof planes
    addParametricPatch(
      poolGlass,
      14,
      30,
      (u, v) => [-7.2 + u * 7.2, baseRy + u * ridgeH, -15.4 + v * 30.8],
      colAmber,
      { groundY: baseRy, uvScaleU: 6, uvScaleV: 15 }
    );
    addParametricPatch(
      poolGlass,
      14,
      30,
      (u, v) => [u * 7.2, baseRy + (1.0 - u) * ridgeH, -15.4 + v * 30.8],
      colAmber,
      { groundY: baseRy, uvScaleU: 6, uvScaleV: 15 }
    );
    // Triangular skylight gable end walls at Z = ±15.4m
    for (const sz of [-1, 1]) {
      const gz = sz * 15.36;
      mbGl.addFlatQuad([-7.2, baseRy, gz], [7.2, baseRy, gz], [0, baseRy + ridgeH, gz], [0, baseRy + ridgeH, gz], colAmber, { groundY: baseRy });
    }

    // Dark-steel ridge spine, longitudinal purlins & sculptural arched truss ribs every 2.0m
    mbSl.addBox(0.0, baseRy + ridgeH + 0.08, 0.0, 0.36, 0.24, 31.2, colBronze, { groundY: baseRy + ridgeH });
    for (const px of [-4.8, -2.4, 2.4, 4.8]) {
      const py = baseRy + (1.0 - Math.abs(px) / 7.2) * ridgeH;
      mbSl.addBox(px, py - 0.06, 0.0, 0.14, 0.16, 30.8, colIronDark, { groundY: py });
    }
    for (let z = -15.0; z <= 15.0; z += 2.0) {
      mbSl.addTube([[-7.2, baseRy, z], [0.0, baseRy + ridgeH, z], [7.2, baseRy, z]], 0.13, 8, colIronDark, { groundY: baseRy });
      mbSl.addTube([[-7.0, baseRy - 0.18, z], [7.0, baseRy - 0.18, z]], 0.052, 6, colBronze, { groundY: baseRy - 0.2 });
      mbSl.addCylinder(0.0, baseRy - 0.18, z, 0.04, 0.04, ridgeH + 0.18, 6, colBronze, { groundY: baseRy });
      mbSl.addTube([[-3.6, baseRy - 0.18, z], [0.0, baseRy + ridgeH * 0.65, z], [3.6, baseRy - 0.18, z]], 0.032, 6, colBronze, { groundY: baseRy });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (8 Gourmet Stalls, Central Communal Benches & Olive Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolStone = createPrimPool(grp, matWalls, "i51_stalls_counters");
    const poolWood = createPrimPool(grp, matParota, "i51_stalls_parota");
    const poolSteel = createPrimPool(grp, matSteel, "i51_stalls_gantries");
    const poolPlants = createPrimPool(grp, matPlants, "i51_indoor_olive_ficus");
    const poolGlow = createPrimPool(grp, matAmberCove, "i51_stall_headers");

    const mbSt = poolStone.get(10000);
    const mbWd = poolWood.get(14000);
    const mbSl = poolSteel.get(12000);
    const mbPl = poolPlants.get(14000);
    const mbGl = poolGlow.get(6000);

    // 8 Artisanal Gourmet Stalls (puestos gourmet) nestled strictly in the 4 corner bays!
    // Keeps X in [-3.4, +3.4] N-S pasillo and Z in [-3.2, +3.2] E-W cross-aisle 100% clear!
    const stalls = [
      { x: -13.6, z: 10.6, yaw: Math.PI * 0.5, accent: colJade },
      { x: -13.6, z: 5.8, yaw: Math.PI * 0.5, accent: colTerracotta },
      { x: -13.6, z: -5.8, yaw: Math.PI * 0.5, accent: colSage },
      { x: -13.6, z: -11.4, yaw: Math.PI * 0.5, accent: colClayWarm },
      { x: 13.6, z: 10.6, yaw: -Math.PI * 0.5, accent: colTerracotta },
      { x: 13.6, z: 5.8, yaw: -Math.PI * 0.5, accent: colJade },
      { x: 13.6, z: -5.8, yaw: -Math.PI * 0.5, accent: colClayWarm },
      { x: 13.6, z: -11.4, yaw: -Math.PI * 0.5, accent: colSage },
    ];

    for (const st of stalls) {
      const cy = Math.cos(st.yaw);
      const sy = Math.sin(st.yaw);
      const xf = (lx, ly, lz) => [st.x + lx * cy + lz * sy, ly, st.z - lx * sy + lz * cy];

      // Travertine + fluted slatted parota service counter
      mbWd.addBox(...xf(0, 0.52, 1.35), 4.0, 0.96, 0.86, colParota, { yaw: st.yaw, groundY: 0.03 });
      for (let fs = -6; fs <= 6; fs++) {
        mbWd.addBox(...xf(fs * 0.29, 0.50, 1.80), 0.14, 0.88, 0.07, colParotaLit, { yaw: st.yaw, groundY: 0.06 });
      }
      mbSt.addBox(...xf(0, 1.04, 1.35), 4.18, 0.10, 0.98, colCream, { yaw: st.yaw, groundY: 0.9 });
      // Tiled ceramic backsplash wall & upper display shelves
      mbSt.addBox(...xf(0, 1.56, -1.25), 4.0, 3.04, 0.34, st.accent, { yaw: st.yaw, groundY: 0.03 });
      mbWd.addBox(...xf(0, 2.04, -0.92), 3.6, 0.08, 0.42, colParotaLit, { yaw: st.yaw, groundY: 1.9 });
      mbWd.addBox(...xf(0, 2.64, -0.92), 3.6, 0.08, 0.42, colParotaLit, { yaw: st.yaw, groundY: 2.5 });
      // Artisan jars/bread domes/espresso equipment silhouettes on counter & shelves
      for (const lx of [-1.35, -0.80, -0.26, 0.26, 0.80, 1.35]) {
        mbSt.addCylinder(...xf(lx, 2.08, -0.92), 0.10, 0.09, 0.34, 10, colCream, { yaw: st.yaw, groundY: 2.0 });
        mbSl.addCylinder(...xf(lx, 2.68, -0.92), 0.09, 0.06, 0.28, 10, colBronze, { yaw: st.yaw, groundY: 2.6 });
      }
      for (const lx of [-1.1, 0.0, 1.1]) {
        mbSl.addCylinder(...xf(lx, 1.09, 1.30), 0.18, 0.14, 0.26, 10, colBronze, { yaw: st.yaw, groundY: 1.0 });
        mbGl.addSphere(...xf(lx, 2.94, 1.34), 0.14, 0.16, 0.14, 6, 8, colAmber, { groundY: 2.8, aoStrength: 0.02 });
      }
      // Overhead steel menu gantry & warm-amber stall header sign strip
      for (const sx of [-1.92, 1.92]) {
        mbSl.addBox(...xf(sx, 2.15, 1.32), 0.10, 2.30, 0.10, colIronDark, { yaw: st.yaw, groundY: 1.0 });
      }
      mbSl.addBox(...xf(0, 3.30, 1.32), 4.10, 0.48, 0.14, colIronDark, { yaw: st.yaw, groundY: 3.0 });
      mbGl.addBox(...xf(0, 3.30, 1.41), 3.72, 0.22, 0.04, colAmber, { yaw: st.yaw, groundY: 3.1, aoStrength: 0.02 });
      // 3 Bar stools facing counter with sculpted brass footrest rings
      for (const lx of [-1.1, 0.0, 1.1]) {
        const sp = xf(lx, 0.032, 2.08);
        mbSl.addCylinder(sp[0], sp[1], sp[2], 0.045, 0.045, 0.72, 8, colIronDark, { groundY: 0.03 });
        mbSl.addRing(sp[0], sp[1] + 0.28, sp[2], 0.16, 0.20, 0.03, 12, colBronze, { groundY: 0.28 });
        mbWd.addCylinder(sp[0], sp[1] + 0.72, sp[2], 0.20, 0.20, 0.06, 12, colParotaLit, { groundY: 0.7 });
      }
    }

    // 4 Corner pocket sculpted communal benches + indoor olive tree planters at (±4.8, ±4.8)
    // Leaves central X in [-3.4, +3.4] & Z in [-3.2, +3.2] 100% open!
    for (const [bx, bz] of [[-4.8, 4.8], [4.8, 4.8], [-4.8, -4.8], [4.8, -4.8]]) {
      mbSt.addRing(bx, 0.032, bz, 0.72, 1.06, 0.50, 12, colSand, { groundY: 0.03, phase: Math.PI / 12 });
      mbWd.addRing(bx, 0.48, bz, 1.02, 1.48, 0.09, 12, colParotaLit, { groundY: 0.4, phase: Math.PI / 12 });
      mbPl.addTreeCluster(bx, 0.36, bz, 1, 0.0, 3.2, colParota, colFoliage, {
        seed: 5100 + Math.round((bx + 10) * 13 + (bz + 10) * 7),
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.36,
      });
    }

    // Exterior Av. Mexico flanking planter trees (strictly inside Z <= 19.0m bounding parcel!)
    for (const tx of [-14.2, -7.2, 7.2, 14.2]) {
      mbPl.addTreeCluster(tx, 0.16, 16.85, 1, 0.0, 3.9, colParota, colFoliage, {
        seed: 5200 + Math.round(tx + 20) * 29,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Continuous Indirect Coves + Nave Chandeliers + Pier Sconces)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matAmberCove, "i51_warm_coves");
    const poolSteel = createPrimPool(grp, matSteel, "i51_chandelier_rods");

    const mbG = poolGlow.get(12000);
    const mbS = poolSteel.get(6000);

    // Continuous indirect warm-amber OLED coves beneath mezzanine fascia edges
    for (const s of [-1, 1]) {
      mbG.addBox(s * 7.12, 4.74, 0.0, 0.08, 0.06, 29.4, colAmber, { groundY: 4.6, aoStrength: 0.02 });
      // Upper clerestory ceiling cove strips lining central nave trusses
      mbG.addBox(s * 6.85, 10.12, 0.0, 0.10, 0.08, 30.2, colOrange, { groundY: 10.0, aoStrength: 0.02 });
      // Warm sconce globes on every structural nave pier (±6.8m)
      for (const pz of [-12.0, -6.0, 6.0, 12.0]) {
        mbS.addBox(s * 6.32, 3.15, pz, 0.18, 0.24, 0.14, colIronDark, { groundY: 3.0 });
        mbG.addSphere(s * 6.18, 3.36, pz, 0.14, 0.18, 0.14, 7, 9, colAmber, { groundY: 3.2, aoStrength: 0.02 });
      }
      // Coffered side gallery recessed warm downlights
      for (const lx of [9.8, 13.6, 16.4]) {
        for (const lz of [-11.0, -4.0, 4.0, 11.0]) {
          mbG.addRing(s * lx, 9.56, lz, 0.10, 0.18, 0.04, 12, colAmber, { groundY: 9.5, aoStrength: 0.02 });
        }
      }
    }
    mbG.addBox(0.0, 4.74, -10.90, 13.4, 0.06, 0.08, colAmber, { groundY: 4.6, aoStrength: 0.02 });

    // 5 Soaring Brass-Ring Chandeliers suspended down the central gourmet pasillo (Y = 7.4..8.4m clear height!)
    for (const cz of [-10.0, -5.0, 0.0, 5.0, 10.0]) {
      mbS.addCylinder(0.0, 8.20, cz, 0.026, 0.026, 2.25, 8, colBronze, { groundY: 8.2 });
      mbG.addRing(0.0, 8.15, cz, 1.05, 1.18, 0.08, 28, colAmber, { groundY: 8.0, aoStrength: 0.02 });
      mbG.addRing(0.0, 7.65, cz, 0.56, 0.68, 0.07, 24, colOrange, { groundY: 7.5, aoStrength: 0.02 });
      for (let a = 0; a < 4; a++) {
        const ang = (a / 4) * Math.PI * 2;
        mbS.addTube([[0, 8.85, cz], [Math.cos(ang) * 1.10, 8.22, cz + Math.sin(ang) * 1.10]], 0.014, 5, colBronze, { groundY: 8.2 });
      }
    }

    // Subtle exterior architectural warm path bollards flanking Av. Mexico walkway
    for (const s of [-1, 1]) {
      for (const bz of [16.2, 18.2]) {
        mbS.addCylinder(s * 4.2, 0.024, bz, 0.09, 0.08, 0.86, 12, colIronDark, { groundY: 0.0 });
        mbG.addRing(s * 4.2, 0.72, bz, 0.065, 0.095, 0.10, 12, colAmber, { groundY: 0.7, aoStrength: 0.02 });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble exact root hierarchy (NO mesh on root, NO duplicate node names!)
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childIndices = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 15.5,
        widthM: 6.0,
        heightM: 4.8,
        hollowDepthM: 31.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI51();
