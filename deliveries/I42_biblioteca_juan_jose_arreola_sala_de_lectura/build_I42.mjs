#!/usr/bin/env node
/**
 * Wave-7 Interior Shard Builder: I42
 * Biblioteca Juan Jose Arreola Sala de Lectura (Periferico Norte, Zapopan)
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
const SHARD_ID = "I42";
const BUILDER_NAME = "build_I42.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Periferico Norte";
const TAU = Math.PI * 2;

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
  const skipCell = opts.skipCell ?? null;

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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.6));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.30, 1.05));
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
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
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

function addBookRow(mb, cx, cy, cz, span, depth, alongZ, seedIdx, palette) {
  let s = (seedIdx * 2654435761) >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const count = Math.max(4, Math.floor(span / 0.44));
  const step = span / count;
  for (let i = 0; i < count; i++) {
    if (rand() < 0.08) continue;
    const h = 0.21 + rand() * 0.13;
    const thick = step * (0.76 + rand() * 0.18);
    const offset = -span * 0.5 + (i + 0.5) * step;
    const col = palette[Math.floor(rand() * palette.length)];
    const px = alongZ ? cx : cx + offset;
    const pz = alongZ ? cz + offset : cz;
    const sx = alongZ ? depth : thick;
    const sz = alongZ ? thick : depth;
    mb.addBox(px, cy + h * 0.5, pz, sx, h, sz, shadeColor(col, 0.88 + rand() * 0.22), { groundY: cy });
  }
}

function buildI42() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I42_Biblioteca_Juan_Jose_Arreola_Sala_Lectura");

  // Warm Zero-Blue Jalisco Library PBR Materials (palette: #EDE6DA #C7B8A1 #8C6D4F #383430 #D8914E #2D6A4F)
  const matStoneFloor = scene.addMaterial("Terrazzo_Travertino_Arreola", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matPlasterWall = scene.addMaterial("Muros_Estuco_Marfil_Arreola", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matOakTimber = scene.addMaterial("Carpinteria_Parota_Libreria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.52,
    doubleSided: true,
  });
  const matBronzeSteel = scene.addMaterial("Bronce_Acero_Estructura", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matJadeAccent = scene.addMaterial("Jade_Jalisco_Tapiceria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matAmberGlass = scene.addMaterial("Cristal_Tragaluz_Ambar", {
    baseColorFactor: [0.46, 0.37, 0.26, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Interior_Arreola", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmCove = scene.addMaterial("Cove_OLED_Ambar_Lectura", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.95, 0.57, 0.14],
    doubleSided: true,
  });

  // Linear colors (zero blue/cyan!)
  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colOak = hexToLinear("#8C6D4F");
  const colOakDark = hexToLinear("#634931");
  const colOakLight = hexToLinear("#AE8B68");
  const colCharcoal = hexToLinear("#383430");
  const colBronze = hexToLinear("#9A7145");
  const colOchre = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#4E7B54");
  const colTerracotta = hexToLinear("#B65E3C");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const bookPalette = [colJade, colJadeLight, colOchre, colSand, colOak, colTerracotta, colIvory, colCharcoal];

  // Exact Dimensions matching WORK_QUEUE.json:
  //   X in [-22.0, +22.0] (44.0m), Z in [-19.0, +19.0] (38.0m), Y in [0.0000, ~13.8m] (<= 14.0m)
  //   Perimeter Hall Walls: X = ±18.5, Z = -15.5 / +16.2
  //   4 Open Unobstructed Walkable Portals:
  //     +Z entrance_main: X in [-2.6, +2.6] (5.2m) x Y in [0.0, 4.64] (4.64m)
  //     -Z rear portal:   X in [-2.4, +2.4] (4.8m) x Y in [0.0, 4.40] (4.40m)
  //     -X / +X portals:  Z in [-2.2, +2.2] (4.4m) x Y in [0.0, 4.20] (4.20m)

  const nodeMap = new Map();
  const frontZ = 16.2;
  const backZ = -15.5;
  const wallX = 18.5;
  const mezY = 5.42;
  const roofY = 11.45;
  const floorTopY = 0.04;

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matStoneFloor, "i42_floor_terrazzo");
    const poolJade = createPrimPool(grp, matJadeAccent, "i42_floor_inlay");
    const poolTact = createPrimPool(grp, matWarmCove, "i42_ada_tactile");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_floor_trim");

    // Solid grounding slab resting cleanly at Y = 0.0000..0.0400 m
    poolFloor.get(64).addBox(0, 0.02, 0, 44.0, 0.04, 38.0, colSand, { groundY: 0.0 });

    // Interior polished terrazzo patterned reading floor (top ~0.046m, flush walkable!)
    addParametricPatch(
      poolFloor,
      56,
      48,
      (u, v) => [-18.4 + u * 36.8, 0.046, -15.4 + v * 31.5],
      (u, v, p) => {
        const x = p[0];
        const z = p[2];
        if (Math.abs(x) < 2.9 || Math.abs(z) < 2.4) return colIvory;
        const checker = (Math.floor((x + 20) * 0.5) + Math.floor((z + 20) * 0.5)) % 2;
        return checker === 0 ? shadeColor(colIvory, 0.96) : shadeColor(colSand, 1.02);
      },
      { groundY: 0.0, uvScaleU: 18, uvScaleV: 16 }
    );

    // Subtle Jade & Bronze wayfinding runner borders flanking the clear central N-S & E-W walkways
    const mbJd = poolJade.get(1500);
    const mbBz = poolBronze.get(1500);
    for (const sx of [-1, 1]) {
      mbJd.addBox(sx * 2.95, 0.050, 0.35, 0.24, 0.008, 31.4, colJade, { groundY: 0.0 });
      mbBz.addBox(sx * 3.12, 0.050, 0.35, 0.06, 0.008, 31.4, colBronze, { groundY: 0.0 });
      mbJd.addBox(0, 0.050, sx * 2.45, 36.8, 0.008, 0.22, colJade, { groundY: 0.0 });
    }
    // Central reading compass medallion at (0, 0)
    mbBz.addRing(0, 0.049, 0, 2.25, 2.42, 0.008, 32, colBronze, { groundY: 0.0 });
    mbJd.addRing(0, 0.049, 0, 1.45, 2.22, 0.007, 32, colJade, { groundY: 0.0 });

    // Raised 0.16m exterior perimeter banqueta curbs (skipping all 4 open portal aprons!)
    const mbFl = poolFloor.get(4000);
    for (const sx of [-1, 1]) {
      // +Z sidewalk segments flanking the 6.8m clear entry ramp
      mbFl.addBox(sx * 12.7, 0.082, 17.6, 18.6, 0.156, 2.8, colSand, { groundY: 0.0 });
      mbFl.addBox(sx * 12.7, 0.084, 18.89, 18.6, 0.160, 0.22, colCharcoal, { groundY: 0.0 });
      // -Z rear sidewalk segments flanking the 6.4m clear rear apron
      mbFl.addBox(sx * 12.6, 0.082, -17.25, 18.8, 0.156, 3.5, colSand, { groundY: 0.0 });
      mbFl.addBox(sx * 12.6, 0.084, -18.89, 18.8, 0.160, 0.22, colCharcoal, { groundY: 0.0 });
      // -X and +X side sidewalks flanking the 6.0m clear side aprons
      mbFl.addBox(sx * 20.25, 0.082, 10.95, 3.5, 0.156, 16.1, colSand, { groundY: 0.0 });
      mbFl.addBox(sx * 20.25, 0.082, -10.95, 3.5, 0.156, 16.1, colSand, { groundY: 0.0 });
      mbFl.addBox(sx * 21.89, 0.084, 10.95, 0.22, 0.160, 16.1, colCharcoal, { groundY: 0.0 });
      mbFl.addBox(sx * 21.89, 0.084, -10.95, 0.22, 0.160, 16.1, colCharcoal, { groundY: 0.0 });
    }

    // 4 Corner ADA yellow tactile wheelchair dome pads on exterior corners
    const mbTc = poolTact.get(4000);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 20.5;
        const cz = sz > 0 ? 17.6 : -17.5;
        mbTc.addBox(cx, 0.164, cz, 1.35, 0.020, 1.15, colAmber, { groundY: 0.16, aoStrength: 0.04 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            mbTc.addCylinder(cx + ix * 0.22, 0.174, cz + iz * 0.20, 0.032, 0.022, 0.016, 6, colOrange, {
              groundY: 0.16,
              capBottom: false,
            });
          }
        }
      }
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (Open +Z Library Portal + 6.0m-Deep Hollow Entry Vestibule)
  //    Center: (0, frontZ = 16.2), side "+Z", width = 5.2m, height = 4.64m, depth = 6.0m
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStoneFloor, "i42_portal_stone");
    const poolOak = createPrimPool(grp, matOakTimber, "i42_portal_parota");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_portal_bronze");
    const poolGlass = createPrimPool(grp, matAmberGlass, "i42_portal_glass");
    const poolGlow = createPrimPool(grp, matWarmCove, "i42_portal_glow");

    const mbSt = poolStone.get(4000);
    const mbWk = poolOak.get(5000);
    const mbBz = poolBronze.get(4000);
    const mbGl = poolGlass.get(1500);
    const mbOl = poolGlow.get(3000);

    // Flush entry threshold mat from exterior street apron into vestibule (zero trip lip!)
    mbSt.addBox(0, 0.048, frontZ + 0.6, 6.2, 0.012, 2.2, colIvory, { groundY: 0.04 });

    // Flanking stone jamb piers & fluted columns (clear aperture X in [-2.6, +2.6] = 5.20m!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 2.95, 2.40, frontZ, 0.70, 4.72, 1.15, colSand, { groundY: 0.04 });
      mbBz.addBox(side * 2.62, 2.34, frontZ + 0.56, 0.12, 4.60, 0.18, colBronze, { groundY: 0.04 });
      mbSt.addCylinder(side * 3.72, 0.04, frontZ + 0.62, 0.36, 0.32, 4.72, 18, colIvory, {
        flutes: 12,
        fluteDepth: 0.07,
        rings: 4,
        groundY: 0.04,
      });
      // Swung-open glass-and-bronze pivot doors parked flush against interior jambs
      const dx = side * 2.45;
      mbGl.addBox(dx, 2.28, frontZ - 1.05, 0.06, 4.38, 1.92, colAmber, { groundY: 0.04 });
      mbBz.addBox(dx, 2.28, frontZ - 2.00, 0.08, 4.42, 0.08, colBronze, { groundY: 0.04 });
      mbBz.addCylinder(dx - side * 0.08, 1.10, frontZ - 1.72, 0.022, 0.022, 1.50, 8, colOchre, { groundY: 1.0 });
    }

    // Cantilevered parota timber marquee canopy strictly ABOVE Y = 4.72m!
    mbBz.addBox(0, 4.92, frontZ + 1.25, 9.2, 0.34, 2.45, colCharcoal, { groundY: 4.72 });
    mbWk.addBox(0, 5.14, frontZ + 1.25, 9.4, 0.12, 2.55, colOak, { groundY: 4.9 });
    for (let s = -14; s <= 14; s++) {
      mbWk.addBox(s * 0.30, 4.72, frontZ + 1.25, 0.12, 0.05, 2.30, colOakLight, { groundY: 4.68 });
    }
    mbOl.addBox(0, 5.12, frontZ + 2.48, 8.2, 0.18, 0.05, colAmber, { groundY: 5.0, aoStrength: 0.02 });

    // 6.0m-Deep Walkable Hollow Entry Vestibule (X: -6.5..+6.5, Z: +10.2..+16.2) opening into main court
    for (const side of [-1, 1]) {
      // Sculpted vestibule framing wing fins (wide open inward into reading hall!)
      mbWk.addBox(side * 6.5, 2.72, frontZ - 3.0, 0.28, 5.36, 0.68, colOak, { groundY: 0.04 });
      // Acoustic directory / welcome kiosks tucked to sides (X = ±4.6)
      mbSt.addBox(side * 4.6, 0.85, frontZ - 2.6, 0.90, 1.62, 0.38, colCharcoal, { groundY: 0.04 });
      mbOl.addBox(side * 4.6, 1.22, frontZ - 2.40, 0.64, 0.72, 0.04, colOchre, { groundY: 0.8, aoStrength: 0.02 });
    }
    // Vestibule ceiling timber baffle slats + twin amber halo rings
    for (let sz = 10.6; sz <= 15.8; sz += 0.65) {
      mbWk.addBox(0, 5.14, sz, 12.6, 0.24, 0.16, colOakLight, { groundY: 4.8 });
    }
    for (const cz of [11.8, 14.4]) {
      mbBz.addCylinder(0, 4.46, cz, 0.028, 0.028, 0.68, 8, colBronze, { groundY: 4.4 });
      mbOl.addRing(0, 4.40, cz, 0.95, 1.12, 0.08, 24, colAmber, { groundY: 4.3, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals (4 Hollow Walls w/ Open N/S/E/W Portals + Clerestory + Fins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matPlasterWall, "i42_perimeter_walls");
    const poolOak = createPrimPool(grp, matOakTimber, "i42_exterior_fins_trim");
    const poolGlass = createPrimPool(grp, matAmberGlass, "i42_clerestory_glass");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_wall_frames");

    // +Z Front Wall (Z = +16.2): hollow opening X in [-2.65, +2.65], Y in [0, 4.68]
    addParametricPatch(
      poolWall,
      54,
      20,
      (u, v) => [-wallX + u * (wallX * 2), 0.04 + v * (roofY - 0.04), frontZ + 0.30],
      (u, v, p) => (p[1] < 1.0 ? colSand : colIvory),
      {
        groundY: 0.04,
        uvScaleU: 18,
        uvScaleV: 6,
        skipCell: (uMid, vMid) => {
          const x = -wallX + uMid * (wallX * 2);
          const y = 0.04 + vMid * (roofY - 0.04);
          return (Math.abs(x) <= 2.65 && y <= 4.68) || (y >= 7.2 && y <= 10.2 && Math.abs(x) > 4.2 && Math.abs(x) < 16.5);
        },
      }
    );
    // Inner face of +Z wall
    addParametricPatch(
      poolWall,
      54,
      20,
      (u, v) => [wallX - u * (wallX * 2), 0.04 + v * (roofY - 0.04), frontZ - 0.30],
      colIvory,
      {
        groundY: 0.04,
        uvScaleU: 18,
        uvScaleV: 6,
        skipCell: (uMid, vMid) => {
          const x = wallX - uMid * (wallX * 2);
          const y = 0.04 + vMid * (roofY - 0.04);
          return (Math.abs(x) <= 2.65 && y <= 4.68) || (y >= 7.2 && y <= 10.2 && Math.abs(x) > 4.2 && Math.abs(x) < 16.5);
        },
      }
    );

    // -Z Rear Wall (Z = -15.5): hollow opening X in [-2.45, +2.45], Y in [0, 4.45]
    addParametricPatch(
      poolWall,
      54,
      20,
      (u, v) => [wallX - u * (wallX * 2), 0.04 + v * (roofY - 0.04), backZ - 0.30],
      (u, v, p) => (p[1] < 1.0 ? colSand : colIvory),
      {
        groundY: 0.04,
        uvScaleU: 18,
        uvScaleV: 6,
        skipCell: (uMid, vMid) => {
          const x = wallX - uMid * (wallX * 2);
          const y = 0.04 + vMid * (roofY - 0.04);
          return (Math.abs(x) <= 2.45 && y <= 4.45) || (y >= 7.2 && y <= 10.2 && Math.abs(x) > 4.2 && Math.abs(x) < 16.5);
        },
      }
    );
    addParametricPatch(
      poolWall,
      54,
      20,
      (u, v) => [-wallX + u * (wallX * 2), 0.04 + v * (roofY - 0.04), backZ + 0.30],
      colIvory,
      {
        groundY: 0.04,
        uvScaleU: 18,
        uvScaleV: 6,
        skipCell: (uMid, vMid) => {
          const x = -wallX + uMid * (wallX * 2);
          const y = 0.04 + vMid * (roofY - 0.04);
          return (Math.abs(x) <= 2.45 && y <= 4.45) || (y >= 7.2 && y <= 10.2 && Math.abs(x) > 4.2 && Math.abs(x) < 16.5);
        },
      }
    );

    // -X and +X Side Walls: hollow openings Z in [-2.25, +2.25], Y in [0, 4.25]
    for (const sx of [-1, 1]) {
      const spanZ = frontZ - backZ;
      addParametricPatch(
        poolWall,
        46,
        20,
        (u, v) => [sx * (wallX + 0.30), 0.04 + v * (roofY - 0.04), sx > 0 ? frontZ - u * spanZ : backZ + u * spanZ],
        (u, v, p) => (p[1] < 1.0 ? colSand : colIvory),
        {
          groundY: 0.04,
          uvScaleU: 16,
          uvScaleV: 6,
          skipCell: (uMid, vMid) => {
            const z = sx > 0 ? frontZ - uMid * spanZ : backZ + uMid * spanZ;
            const y = 0.04 + vMid * (roofY - 0.04);
            return (Math.abs(z) <= 2.25 && y <= 4.25) || (y >= 7.2 && y <= 10.2 && Math.abs(z) > 4.0 && Math.abs(z) < 13.0);
          },
        }
      );
      addParametricPatch(
        poolWall,
        46,
        20,
        (u, v) => [sx * (wallX - 0.30), 0.04 + v * (roofY - 0.04), sx > 0 ? backZ + u * spanZ : frontZ - u * spanZ],
        colIvory,
        {
          groundY: 0.04,
          uvScaleU: 16,
          uvScaleV: 6,
          skipCell: (uMid, vMid) => {
            const z = sx > 0 ? backZ + uMid * spanZ : frontZ - uMid * spanZ;
            const y = 0.04 + vMid * (roofY - 0.04);
            return (Math.abs(z) <= 2.25 && y <= 4.25) || (y >= 7.2 && y <= 10.2 && Math.abs(z) > 4.0 && Math.abs(z) < 13.0);
          },
        }
      );
    }

    // Thick corner return piers & bronze frames for rear/side open portals + clerestory glazing
    const mbGl = poolGlass.get(2500);
    const mbBz = poolBronze.get(5000);
    const mbWk = poolOak.get(8000);

    for (const sx of [-1, 1]) {
      // Corner pilasters outside
      poolWall.get(200).addBox(sx * (wallX + 0.35), roofY * 0.5, frontZ + 0.35, 0.90, roofY, 0.90, colSand, { groundY: 0.04 });
      poolWall.get(200).addBox(sx * (wallX + 0.35), roofY * 0.5, backZ - 0.35, 0.90, roofY, 0.90, colSand, { groundY: 0.04 });
      // Clerestory amber glazing + vertical parota timber brise-soleil fins on +Z & -Z
      mbGl.addBox(sx * 10.35, 8.70, frontZ, 12.2, 2.95, 0.12, colAmber, { groundY: 7.2 });
      mbGl.addBox(sx * 10.35, 8.70, backZ, 12.2, 2.95, 0.12, colAmber, { groundY: 7.2 });
      mbGl.addBox(sx * wallX, 8.70, 8.50, 0.12, 2.95, 8.9, colAmber, { groundY: 7.2 });
      mbGl.addBox(sx * wallX, 8.70, -8.50, 0.12, 2.95, 8.9, colAmber, { groundY: 7.2 });
      for (let fx = 4.6; fx <= 16.0; fx += 0.95) {
        mbWk.addBox(sx * fx, 8.70, frontZ + 0.52, 0.14, 3.25, 0.42, colOak, { groundY: 7.1 });
        mbWk.addBox(sx * fx, 8.70, backZ - 0.52, 0.14, 3.25, 0.42, colOak, { groundY: 7.1 });
      }
      for (let fz = 4.5; fz <= 12.5; fz += 1.0) {
        mbWk.addBox(sx * (wallX + 0.52), 8.70, fz, 0.42, 3.25, 0.14, colOak, { groundY: 7.1 });
        mbWk.addBox(sx * (wallX + 0.52), 8.70, -fz, 0.42, 3.25, 0.14, colOak, { groundY: 7.1 });
      }
      // Side open portal jamb trims (clear Z in [-2.2, +2.2])
      mbBz.addBox(sx * wallX, 2.15, -2.36, 0.72, 4.22, 0.24, colBronze, { groundY: 0.04 });
      mbBz.addBox(sx * wallX, 2.15, 2.36, 0.72, 4.22, 0.24, colBronze, { groundY: 0.04 });
      mbBz.addBox(sx * wallX, 4.38, 0, 0.76, 0.28, 5.00, colCharcoal, { groundY: 4.2 });
    }
    // Rear -Z portal jamb trims (clear X in [-2.4, +2.4])
    mbBz.addBox(-2.56, 2.24, backZ, 0.24, 4.42, 0.72, colBronze, { groundY: 0.04 });
    mbBz.addBox(2.56, 2.24, backZ, 0.24, 4.42, 0.72, colBronze, { groundY: 0.04 });
    mbBz.addBox(0, 4.58, backZ, 5.40, 0.28, 0.76, colCharcoal, { groundY: 4.4 });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (16 Monumental Fluted Columns + Lower/Upper Arcades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolCol = createPrimPool(grp, matPlasterWall, "i42_columns_arches");
    const poolTrim = createPrimPool(grp, matStoneFloor, "i42_col_bases_caps");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_col_bands");

    const mbCl = poolCol.get(16000);
    const mbTr = poolTrim.get(6000);
    const mbBz = poolBronze.get(2000);

    // 16 Monumental interior columns framing the double-height reading court (clear of all 4 portals!)
    const colX = [-15.2, -9.8, 9.8, 15.2];
    const colZ = [-9.6, -3.2, 3.2, 9.6];
    for (const cx of colX) {
      for (const cz of colZ) {
        mbTr.addBox(cx, 0.36, cz, 1.18, 0.64, 1.18, colSand, { groundY: 0.04 });
        mbBz.addRing(cx, 0.68, cz, 0.44, 0.54, 0.08, 16, colBronze, { groundY: 0.65 });
        mbCl.addCylinder(cx, 0.76, cz, 0.46, 0.42, roofY - 1.24, 24, colIvory, {
          flutes: 14,
          fluteDepth: 0.075,
          rings: 4,
          groundY: 0.75,
        });
        mbBz.addRing(cx, mezY - 0.14, cz, 0.43, 0.51, 0.08, 16, colBronze, { groundY: mezY - 0.2 });
        mbTr.addBox(cx, roofY - 0.34, cz, 1.24, 0.34, 1.24, colSand, { groundY: roofY - 0.5 });
      }
    }

    // Semicircular ground & mezzanine arcade arches running along the court edges (X = ±9.8)
    for (const sx of [-1, 1]) {
      for (const cz of [-6.4, 0.0, 6.4]) {
        mbCl.addArch(sx * 9.8, 0.04, cz, 6.4, mezY - 0.16, 0.74, 0.62, 16, colIvory, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: 0.04,
        });
        mbCl.addArch(sx * 9.8, mezY + 0.18, cz, 6.4, roofY - mezY - 0.30, 0.68, 0.58, 16, colSand, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: mezY,
        });
      }
      // Cross-aisle arches at Z = ±9.6 spanning from inner column (±9.8) to outer column (±15.2)
      for (const cz of [-9.6, 9.6]) {
        mbCl.addArch(sx * 12.5, 0.04, cz, 5.4, mezY - 0.16, 0.70, 0.56, 14, colIvory, {
          keystone: true,
          groundY: 0.04,
        });
      }
    }

    // North & South wide dramatic reading court arches at Z = -9.6 and Z = +9.6 (spanning X = ±9.8 -> 19.6m? Split via twin mid piers? Better: sleek upper arched lintels along mezzanine!)
    for (const sz of [-1, 1]) {
      mbCl.addArch(0, mezY + 0.18, sz * 9.6, 19.6, roofY - mezY - 0.30, 0.68, 0.64, 24, colIvory, {
        keystone: false,
        spandrel: false,
        groundY: mezY,
      });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (U-Shaped Mezzanine + Bridge + Guardrails + Twin Open Stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matStoneFloor, "i42_mezzanine_slab");
    const poolOak = createPrimPool(grp, matOakTimber, "i42_mezzanine_timber");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_guardrails_stairs");
    const poolGlass = createPrimPool(grp, matAmberGlass, "i42_balustrade_glass");

    const mbSl = poolSlab.get(4000);
    const mbWk = poolOak.get(8000);
    const mbBz = poolBronze.get(12000);
    const mbGl = poolGlass.get(3000);

    // West & East mezzanine galleries (X: -18.2..-9.8 and +9.8..+18.2, Z: -15.2..+15.9)
    for (const sx of [-1, 1]) {
      mbSl.addBox(sx * 14.0, mezY, 0.35, 8.4, 0.36, 31.1, colSand, { groundY: mezY - 0.2 });
      mbWk.addBox(sx * 14.0, mezY + 0.20, 0.35, 8.4, 0.05, 31.1, colOakLight, { groundY: mezY });
      // Fascia lip facing central atrium
      mbWk.addBox(sx * 9.8, mezY, 0.35, 0.22, 0.44, 19.6, colOakDark, { groundY: mezY - 0.2 });
      // Glass & bronze balustrade along atrium edge (Z: -9.6..+9.6, leaving stair landings clear!)
      mbGl.addBox(sx * 9.72, mezY + 0.72, 0.0, 0.05, 0.98, 12.2, colAmber, { groundY: mezY });
      mbWk.addBox(sx * 9.72, mezY + 1.24, 0.0, 0.14, 0.08, 12.4, colOak, { groundY: mezY + 1.1 });
      for (let z = -6.0; z <= 6.0; z += 1.5) {
        mbBz.addCylinder(sx * 9.72, mezY + 0.20, z, 0.032, 0.032, 1.02, 8, colBronze, { groundY: mezY });
      }
    }

    // Rear -Z mezzanine gallery (X: -9.8..+9.8, Z: -15.2..-9.6) & front +Z viewing bridge (Z: +11.6..+15.9)
    mbSl.addBox(0, mezY, -12.4, 19.6, 0.36, 5.6, colSand, { groundY: mezY - 0.2 });
    mbWk.addBox(0, mezY + 0.20, -12.4, 19.6, 0.05, 5.6, colOakLight, { groundY: mezY });
    mbGl.addBox(0, mezY + 0.72, -9.62, 19.6, 0.98, 0.05, colAmber, { groundY: mezY });
    mbWk.addBox(0, mezY + 1.24, -9.62, 19.6, 0.08, 0.14, colOak, { groundY: mezY + 1.1 });
    for (let x = -9.0; x <= 9.0; x += 1.5) {
      mbBz.addCylinder(x, mezY + 0.20, -9.62, 0.032, 0.032, 1.02, 8, colBronze, { groundY: mezY });
    }

    mbSl.addBox(0, mezY, 13.75, 19.6, 0.36, 4.3, colSand, { groundY: mezY - 0.2 });
    mbWk.addBox(0, mezY + 0.20, 13.75, 19.6, 0.05, 4.3, colOakLight, { groundY: mezY });
    mbGl.addBox(0, mezY + 0.72, 11.62, 19.6, 0.98, 0.05, colAmber, { groundY: mezY });
    mbWk.addBox(0, mezY + 1.24, 11.62, 19.6, 0.08, 0.14, colOak, { groundY: mezY + 1.1 });
    for (let x = -9.0; x <= 9.0; x += 1.5) {
      mbBz.addCylinder(x, mezY + 0.20, 11.62, 0.032, 0.032, 1.02, 8, colBronze, { groundY: mezY });
    }

    // Twin Open Sculptural Staircases flanking the -Z/side atrium bays (X = ±10.9, Z: -3.2..-9.6 & +3.2..+9.6)
    // Placed outside the central 14m reading court & completely clear of all 4 portals!
    for (const sx of [-1, 1]) {
      const stairX = sx * 12.6;
      const numSteps = 22;
      const zStart = 10.6;
      const zEnd = 3.2;
      // Twin diagonal steel stringer beams
      for (const railOff of [-1.05, 1.05]) {
        mbBz.addTube(
          [[stairX + railOff, 0.16, zStart], [stairX + railOff, mezY + 0.14, zEnd]],
          0.11,
          8,
          colCharcoal,
          { groundY: 0.04 }
        );
        // Sculpted oak handrail
        mbWk.addTube(
          [[stairX + railOff, 1.04, zStart], [stairX + railOff, mezY + 1.16, zEnd]],
          0.048,
          8,
          colOak,
          { groundY: 0.8 }
        );
      }
      // 22 cantilevered warm parota oak treads + crisp vertical bronze balusters
      for (let i = 0; i < numSteps; i++) {
        const t = (i + 0.5) / numSteps;
        const sy = 0.04 + t * (mezY + 0.16);
        const sz = zStart + t * (zEnd - zStart);
        mbWk.addBox(stairX, sy, sz, 2.28, 0.08, 0.36, colOakLight, { groundY: sy - 0.1 });
        if (i % 2 === 0) {
          mbBz.addCylinder(stairX - 1.05, sy, sz, 0.022, 0.022, 0.98, 6, colBronze, { groundY: sy });
          mbBz.addCylinder(stairX + 1.05, sy, sz, 0.022, 0.022, 0.98, 6, colBronze, { groundY: sy });
        }
      }
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Coffered Timber Ribs, Roof Deck & Sawtooth Skylights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolRoof = createPrimPool(grp, matPlasterWall, "i42_roof_deck_parapets");
    const poolRibs = createPrimPool(grp, matOakTimber, "i42_coffered_glulam_ribs");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_skylight_mullions");
    const poolGlass = createPrimPool(grp, matAmberGlass, "i42_skylight_glazing");

    const mbRf = poolRoof.get(4000);
    const mbRb = poolRibs.get(10000);
    const mbBz = poolBronze.get(6000);
    const mbGl = poolGlass.get(3000);

    // Perimeter flat roof slab surrounding the grand open central skylight well (X: -10.8..+10.8, Z: -8.6..+8.6)
    mbRf.addBox(-14.8, roofY + 0.25, 0.35, 8.0, 0.50, 32.3, colIvory, { groundY: roofY });
    mbRf.addBox(14.8, roofY + 0.25, 0.35, 8.0, 0.50, 32.3, colIvory, { groundY: roofY });
    mbRf.addBox(0, roofY + 0.25, 12.6, 21.6, 0.50, 7.8, colIvory, { groundY: roofY });
    mbRf.addBox(0, roofY + 0.25, -12.2, 21.6, 0.50, 7.2, colIvory, { groundY: roofY });

    // Exterior roof parapet walls + cornice trim (wrapping entire 37.6 x 32.3m building)
    mbRf.addCorniceProfile(0, roofY + 0.02, 0.35, 0, 0.52, null, colSand, {
      wrapRect: [38.0, 32.6],
      height: 0.72,
      groundY: roofY,
    });
    mbBz.addBox(0, roofY + 0.80, frontZ + 0.35, 38.8, 0.14, 0.52, colCharcoal, { groundY: roofY + 0.6 });
    mbBz.addBox(0, roofY + 0.80, backZ - 0.35, 38.8, 0.14, 0.52, colCharcoal, { groundY: roofY + 0.6 });
    mbBz.addBox(-wallX - 0.35, roofY + 0.80, 0.35, 0.52, 0.14, 33.0, colCharcoal, { groundY: roofY + 0.6 });
    mbBz.addBox(wallX + 0.35, roofY + 0.80, 0.35, 0.52, 0.14, 33.0, colCharcoal, { groundY: roofY + 0.6 });

    // Grand criss-crossing coffered glulam oak ceiling ribs spanning full interior
    for (let x = -16.8; x <= 16.8; x += 3.36) {
      mbRb.addBox(x, roofY - 0.42, 0.35, 0.34, 0.84, 31.6, colOak, { groundY: roofY - 0.8 });
    }
    for (let z = -13.6; z <= 14.4; z += 3.5) {
      mbRb.addBox(0, roofY - 0.36, z, 36.8, 0.72, 0.32, colOakLight, { groundY: roofY - 0.7 });
    }

    // Triple Pitched Amber Daylight Skylight Monitors rising over central atrium (maxY ~13.78m <= 14.0m!)
    for (const mz of [-5.6, 0.0, 5.6]) {
      mbGl.addGabledRoof(0, roofY + 0.46, mz, 21.6, 1.62, 5.0, colAmber, {
        ridgeAlong: "x",
        overhang: 0.12,
        thickness: 0.10,
        gableWalls: true,
        gableRgba: colCharcoal,
        ridgeCap: true,
        groundY: roofY,
      });
      // Mullion ribs along each skylight monitor
      for (let mx = -9.6; mx <= 9.6; mx += 2.4) {
        mbBz.addTube([[mx, roofY + 0.56, mz - 2.52], [mx, roofY + 2.18, mz], [mx, roofY + 0.56, mz + 2.52]], 0.06, 6, colBronze, {
          groundY: roofY + 0.5,
        });
      }
    }

    // Minimalist screened roof ventilation boxes flanking skylight well (for aerial accuracy)
    for (const sx of [-1, 1]) {
      mbBz.addBox(sx * 14.8, roofY + 0.96, -8.5, 3.2, 0.92, 2.4, colCharcoal, { groundY: roofY + 0.5 });
      mbBz.addRing(sx * 14.8, roofY + 1.44, -8.5, 0.38, 0.64, 0.08, 14, colBronze, { groundY: roofY + 1.3 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (Bookshelves, Reading Tables, Chairs, Desk & Planters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolOak = createPrimPool(grp, matOakTimber, "i42_tables_bookshelves");
    const poolBooks = createPrimPool(grp, matPlasterWall, "i42_books_catalog");
    const poolJade = createPrimPool(grp, matJadeAccent, "i42_chairs_jade_cushions");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_furniture_frames");
    const poolStone = createPrimPool(grp, matStoneFloor, "i42_vitrines_planters");
    const poolPlant = createPrimPool(grp, matBotanical, "i42_indoor_ficus");

    const mbWk = poolOak.get(10000);
    const mbBk = poolBooks.get(20000);
    const mbJd = poolJade.get(6000);
    const mbBz = poolBronze.get(9000);
    const mbSt = poolStone.get(4000);

    // 1. Perimeter Double-Height Wall Bookshelves filled with multi-colored warm books!
    let seed = 100;
    const placeWallShelf = (x, yBase, z, span, alongZ, levels = 6) => {
      const shelfH = 0.44;
      const totalH = levels * shelfH;
      const depth = 0.56;
      const sx = alongZ ? depth : span;
      const sz = alongZ ? span : depth;
      mbWk.addBox(x, yBase + totalH * 0.5, z, sx, totalH, sz, colOakDark, { groundY: yBase });
      for (let lv = 0; lv < levels; lv++) {
        const sy = yBase + 0.08 + lv * shelfH;
        mbWk.addBox(x, sy, z, sx + 0.04, 0.04, sz + 0.04, colOakLight, { groundY: yBase });
        addBookRow(mbBk, x, sy + 0.02, z, span - 0.16, depth * 0.72, alongZ, seed++, bookPalette);
      }
    };

    for (const sx of [-1, 1]) {
      // Side walls (-X and +X), ground & mezzanine levels, avoiding open side portals (|Z| < 3.6)
      for (const bz of [-11.5, -6.4, 6.4, 11.5]) {
        placeWallShelf(sx * (wallX - 0.65), 0.04, bz, 4.4, true, 7);
        placeWallShelf(sx * (wallX - 0.65), mezY + 0.22, bz, 4.4, true, 4);
      }
      // Front & rear walls flanking central portals (|X| > 4.6)
      for (const bx of [7.8, 13.6]) {
        placeWallShelf(sx * bx, 0.04, frontZ - 0.65, 4.6, false, 7);
        placeWallShelf(sx * bx, 0.04, backZ + 0.65, 4.6, false, 7);
        placeWallShelf(sx * bx, mezY + 0.22, backZ + 0.65, 4.6, false, 4);
      }
    }

    // 2. Freestanding Double-Sided Side-Aisle Bookstacks (|X| = 14.5, clear of walkways!)
    for (const sx of [-1, 1]) {
      for (const sz of [-6.4, 6.4]) {
        placeWallShelf(sx * 14.8, 0.04, sz, 3.6, true, 5);
        placeWallShelf(sx * 14.8, mezY + 0.22, sz, 3.6, true, 4);
      }
    }

    // 3. 8 Grand Parota Reading Tables + 48 Sculpted Reading Chairs in Central Court Quadrants
    //    (Leaves wide 5.2m N-S central aisle X in [-2.8, +2.8] & 4.4m E-W aisle Z in [-2.4, +2.4] completely OPEN!)
    const tableSpots = [
      [-6.0, -7.2], [-6.0, -4.4], [6.0, -7.2], [6.0, -4.4],
      [-6.0, 4.4], [-6.0, 7.2], [6.0, 4.4], [6.0, 7.2],
    ];
    for (const [tx, tz] of tableSpots) {
      // Table top & bronze legs
      mbWk.addBox(tx, 0.78, tz, 4.2, 0.09, 1.38, colOakLight, { groundY: 0.70 });
      for (const lx of [-1.75, 1.75]) {
        mbBz.addBox(tx + lx, 0.39, tz, 0.12, 0.70, 1.05, colCharcoal, { groundY: 0.04 });
      }
      // 6 Sculpted chairs per table (3 north, 3 south)
      for (const side of [-1, 1]) {
        for (const ox of [-1.35, 0.0, 1.35]) {
          const cx = tx + ox;
          const cz = tz + side * 0.92;
          mbJd.addBox(cx, 0.46, cz, 0.50, 0.09, 0.46, colJade, { groundY: 0.40 });
          mbJd.addBox(cx, 0.74, cz + side * 0.22, 0.48, 0.46, 0.08, colJadeLight, { groundY: 0.45 });
          mbBz.addCylinder(cx - 0.18, 0.04, cz - 0.16, 0.02, 0.02, 0.42, 6, colBronze, { groundY: 0.04 });
          mbBz.addCylinder(cx + 0.18, 0.04, cz - 0.16, 0.02, 0.02, 0.42, 6, colBronze, { groundY: 0.04 });
          mbBz.addCylinder(cx - 0.18, 0.04, cz + 0.16, 0.02, 0.02, 0.42, 6, colBronze, { groundY: 0.04 });
          mbBz.addCylinder(cx + 0.18, 0.04, cz + 0.16, 0.02, 0.02, 0.42, 6, colBronze, { groundY: 0.04 });
        }
      }
    }

    // 4. Sculpted Curved Information/Circulation Desk (offset to front-west, X = -5.8, Z = +11.6)
    mbSt.addCylinder(-5.8, 0.04, 11.6, 1.65, 1.65, 1.02, 22, colSand, { flutes: 14, fluteDepth: 0.06, groundY: 0.04 });
    mbWk.addCylinder(-5.8, 1.06, 11.6, 1.78, 1.78, 0.08, 22, colOak, { groundY: 1.0 });

    // 5. Exhibition Display Vitrines & Reading Benches (front-east & rear)
    for (const [vx, vz] of [[5.8, 11.6], [7.8, 11.6]]) {
      mbSt.addBox(vx, 0.56, vz, 0.92, 1.04, 0.92, colCharcoal, { groundY: 0.04 });
      mbJd.addBox(vx, 1.12, vz, 0.72, 0.10, 0.72, colOchre, { groundY: 1.0 });
      mbSt.addLathe(vx, 1.18, vz, [[0.18, 0], [0.22, 0.24], [0.14, 0.42], [0.0, 0.50]], 12, colBronze, { groundY: 1.15 });
    }
    for (const bx of [-5.8, 5.8]) {
      mbWk.addBox(bx, 0.46, -11.4, 2.8, 0.09, 0.70, colOakLight, { groundY: 0.36 });
      mbBz.addBox(bx - 1.1, 0.23, -11.4, 0.12, 0.38, 0.58, colCharcoal, { groundY: 0.04 });
      mbBz.addBox(bx + 1.1, 0.23, -11.4, 0.12, 0.38, 0.58, colCharcoal, { groundY: 0.04 });
    }

    // 6. 8 Indoor Travertine Planters with Jade Ficus Trees framing the reading atrium
    const indoorTrees = [
      [-8.6, -10.8], [8.6, -10.8], [-8.6, 10.8], [8.6, 10.8],
      [-17.2, 4.4], [17.2, 4.4], [-17.2, -4.4], [17.2, -4.4],
    ];
    for (let i = 0; i < indoorTrees.length; i++) {
      const [tx, tz] = indoorTrees[i];
      mbSt.addRing(tx, 0.04, tz, 0.44, 0.62, 0.58, 14, colSand, { groundY: 0.04 });
      poolPlant.get(2500).addTreeCluster(tx, 0.30, tz, 1, 0.0, 3.3 + (i % 2) * 0.4, colOakDark, colJadeLight, {
        seed: 4200 + i * 29,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.25,
      });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Indirect Coves, Task Lamps, Chandeliers & Portal Washes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matWarmCove, "i42_amber_coves");
    const poolBronze = createPrimPool(grp, matBronzeSteel, "i42_chandelier_rods");

    const mbOl = poolGlow.get(7000);
    const mbBz = poolBronze.get(3000);

    // Continuous indirect warm-amber OLED coves tucked under the mezzanine soffits
    for (const sx of [-1, 1]) {
      mbOl.addBox(sx * 9.96, mezY - 0.20, 0.0, 0.14, 0.06, 19.2, colAmber, { groundY: mezY - 0.3, aoStrength: 0.02 });
    }
    mbOl.addBox(0, mezY - 0.20, -9.80, 19.2, 0.06, 0.14, colAmber, { groundY: mezY - 0.3, aoStrength: 0.02 });
    mbOl.addBox(0, mezY - 0.20, 11.78, 19.2, 0.06, 0.14, colAmber, { groundY: mezY - 0.3, aoStrength: 0.02 });

    // Coffered skylight well perimeter warm-amber lighting coves
    mbOl.addBox(-10.8, roofY - 0.08, 0.0, 0.18, 0.10, 17.4, colOchre, { groundY: roofY - 0.2, aoStrength: 0.02 });
    mbOl.addBox(10.8, roofY - 0.08, 0.0, 0.18, 0.10, 17.4, colOchre, { groundY: roofY - 0.2, aoStrength: 0.02 });
    mbOl.addBox(0, roofY - 0.08, -8.6, 21.8, 0.10, 0.18, colOchre, { groundY: roofY - 0.2, aoStrength: 0.02 });
    mbOl.addBox(0, roofY - 0.08, 8.6, 21.8, 0.10, 0.18, colOchre, { groundY: roofY - 0.2, aoStrength: 0.02 });

    // Classic linear warm-amber banker/library task lamps along every reading table spine
    const tableSpots = [
      [-6.0, -7.2], [-6.0, -4.4], [6.0, -7.2], [6.0, -4.4],
      [-6.0, 4.4], [-6.0, 7.2], [6.0, 4.4], [6.0, 7.2],
    ];
    for (const [tx, tz] of tableSpots) {
      mbBz.addCylinder(tx - 1.35, 0.82, tz, 0.026, 0.022, 0.42, 8, colBronze, { groundY: 0.8 });
      mbBz.addCylinder(tx + 1.35, 0.82, tz, 0.026, 0.022, 0.42, 8, colBronze, { groundY: 0.8 });
      mbBz.addBox(tx, 1.24, tz, 2.86, 0.07, 0.18, colJade, { groundY: 1.1 });
      mbOl.addBox(tx, 1.19, tz, 2.72, 0.04, 0.11, colAmber, { groundY: 1.1, aoStrength: 0.02 });
    }

    // 3 Grand Suspended Concentric Bronze-and-Amber Halo Chandeliers in central soaring reading atrium
    for (const cz of [-5.2, 0.0, 5.2]) {
      const rMain = cz === 0 ? 2.45 : 1.75;
      mbBz.addCylinder(0, 7.65, cz, 0.036, 0.036, roofY - 7.65, 8, colBronze, { groundY: 7.5 });
      mbOl.addRing(0, 7.58, cz, rMain - 0.18, rMain, 0.11, 32, colAmber, { groundY: 7.5, aoStrength: 0.02 });
      mbOl.addRing(0, 7.26, cz, rMain * 0.56 - 0.14, rMain * 0.56, 0.09, 28, colOrange, { groundY: 7.2, aoStrength: 0.02 });
      for (let s = 0; s < 4; s++) {
        const a = (TAU * s) / 4;
        mbBz.addTube([[0, roofY - 0.3, cz], [Math.cos(a) * (rMain - 0.08), 7.66, cz + Math.sin(a) * (rMain - 0.08)]], 0.018, 6, colBronze, {
          groundY: 7.5,
        });
      }
    }

    // Soft warm vertical light washes framing interior portals
    for (const sx of [-1, 1]) {
      mbOl.addBox(sx * 2.58, 2.25, backZ + 0.36, 0.05, 4.10, 0.05, colAmber, { groundY: 0.2, aoStrength: 0.02 });
      mbOl.addBox(sx * (wallX - 0.36), 2.15, -2.30, 0.05, 3.90, 0.05, colAmber, { groundY: 0.2, aoStrength: 0.02 });
      mbOl.addBox(sx * (wallX - 0.36), 2.15, 2.30, 0.05, 3.90, 0.05, colAmber, { groundY: 0.2, aoStrength: 0.02 });
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }

  const orderedChildren = childNames.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: frontZ,
        widthM: 4.8,
        heightM: 4.64,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI42();
