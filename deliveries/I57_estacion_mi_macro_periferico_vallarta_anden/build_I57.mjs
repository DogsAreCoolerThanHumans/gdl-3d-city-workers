#!/usr/bin/env node
/**
 * Wave-8 Interior Shard Builder: I57
 * Estacion Mi Macro Periferico Vallarta Anden (Zapopan / Guadalajara)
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
const SHARD_ID = "I57";
const BUILDER_NAME = "build_I57.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Periferico Poniente";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s.id === id);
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

function hash01(i, seed = 17.3) {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function addBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addCyl(pool, cx, y0, cz, rBot, rTop, h, segs, rgba, opts = {}) {
  const est = (segs * 2 + 12) * Math.max(2, (opts.rings ?? 1) + 2);
  pool.get(est).addCylinder(cx, y0, cz, rBot, rTop, h, segs, rgba, opts);
}

function addTube(pool, pts, r, segs, rgba, opts = {}) {
  const est = (pts.length + 1) * (segs + 1) + 16;
  pool.get(est).addTube(pts, r, segs, rgba, opts);
}

function addSphere(pool, cx, cy, cz, rx, ry, rz, lat, lon, rgba, opts = {}) {
  const est = (lat + 2) * (lon + 2) + 8;
  pool.get(est).addSphere(cx, cy, cz, rx, ry, rz, lat, lon, rgba, opts);
}

function addArch(pool, cx, y0, cz, w, h, d, t, segs, rgba, opts = {}) {
  const est = segs * 40 + 64;
  pool.get(est).addArch(cx, y0, cz, w, h, d, t, segs, rgba, opts);
}

function addBeveledSlab(pool, cx, y0, cz, sx, sy, sz, rgba, bevel = 0.03, opts = {}) {
  const b = Math.min(bevel, sx * 0.2, sz * 0.2, sy * 0.45);
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const ix = hx - b;
  const iz = hz - b;
  const yTop = y0 + sy;
  const yMid = y0 + sy - b;
  const mb = pool.get(36);

  const bot = [
    [cx - hx, y0, cz - hz],
    [cx + hx, y0, cz - hz],
    [cx + hx, y0, cz + hz],
    [cx - hx, y0, cz + hz],
  ];
  const mid = [
    [cx - hx, yMid, cz - hz],
    [cx + hx, yMid, cz - hz],
    [cx + hx, yMid, cz + hz],
    [cx - hx, yMid, cz + hz],
  ];
  const top = [
    [cx - ix, yTop, cz - iz],
    [cx + ix, yTop, cz - iz],
    [cx + ix, yTop, cz + iz],
    [cx - ix, yTop, cz + iz],
  ];

  // Top face
  mb.addFlatQuad(top[3], top[2], top[1], top[0], shadeColor(rgba, 1.03), opts);
  // 4 vertical side faces
  mb.addFlatQuad(bot[3], bot[2], mid[2], mid[3], shadeColor(rgba, 0.92), opts); // +Z
  mb.addFlatQuad(bot[1], bot[0], mid[0], mid[1], shadeColor(rgba, 0.90), opts); // -Z
  mb.addFlatQuad(bot[2], bot[1], mid[1], mid[2], shadeColor(rgba, 0.94), opts); // +X
  mb.addFlatQuad(bot[0], bot[3], mid[3], mid[0], shadeColor(rgba, 0.91), opts); // -X
  // 4 beveled chamfer edges
  mb.addFlatQuad(mid[3], mid[2], top[2], top[3], shadeColor(rgba, 1.06), opts);
  mb.addFlatQuad(mid[1], mid[0], top[0], top[1], shadeColor(rgba, 1.04), opts);
  mb.addFlatQuad(mid[2], mid[1], top[1], top[2], shadeColor(rgba, 1.05), opts);
  mb.addFlatQuad(mid[0], mid[3], top[3], top[0], shadeColor(rgba, 1.02), opts);
}

/**
 * Helper to place a tactile warning dome row (blister pavers) on horizontal ground.
 */
function addTactileRow(pool, x0, x1, z, yTop, count, rgba) {
  const step = (x1 - x0) / Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const x = x0 + i * step;
    addBox(pool, x, yTop + 0.008, z, 0.075, 0.016, 0.075, rgba, { skipBottom: true });
  }
}

/**
 * Helper to add a louvered cladding bank along X or Z.
 */
function addLouverPanel(pool, cx, y0, cz, length, height, depth, alongAxis, slats, rgba, frameRgba) {
  const isX = alongAxis === "x";
  const sx = isX ? length : depth;
  const sz = isX ? depth : length;
  const frameT = 0.09;

  // Frame perimeter
  addBox(pool, cx, y0 + frameT * 0.5, cz, sx, frameT, sz, frameRgba);
  addBox(pool, cx, y0 + height - frameT * 0.5, cz, sx, frameT, sz, frameRgba);
  if (isX) {
    addBox(pool, cx - length * 0.5 + frameT * 0.5, y0 + height * 0.5, cz, frameT, height, sz, frameRgba);
    addBox(pool, cx + length * 0.5 - frameT * 0.5, y0 + height * 0.5, cz, frameT, height, sz, frameRgba);
  } else {
    addBox(pool, cx, y0 + height * 0.5, cz - length * 0.5 + frameT * 0.5, sx, height, frameT, frameRgba);
    addBox(pool, cx, y0 + height * 0.5, cz + length * 0.5 - frameT * 0.5, sx, height, frameT, frameRgba);
  }

  // Horizontal angled louver blades
  const innerH = height - frameT * 2;
  const stepY = innerH / slats;
  for (let i = 0; i < slats; i++) {
    const sy = y0 + frameT + (i + 0.5) * stepY;
    const tone = 0.94 + hash01(i, cx + cz) * 0.1;
    if (isX) {
      addBox(pool, cx, sy, cz, length - frameT * 2, 0.032, depth * 0.72, shadeColor(rgba, tone));
    } else {
      addBox(pool, cx, sy, cz, depth * 0.72, 0.032, length - frameT * 2, shadeColor(rgba, tone));
    }
  }
}

/**
 * Helper to add a tubular guardrail span with vertical balusters and posts.
 */
function addRailSpan(pool, x0, z0, x1, z1, yBase, height, postsCount, railRgba, woodRgba = null) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.15) return;

  // Top & mid rails
  addTube(pool, [[x0, yBase + height, z0], [x1, yBase + height, z1]], 0.034, 8, woodRgba || railRgba);
  addTube(pool, [[x0, yBase + height * 0.86, z0], [x1, yBase + height * 0.86, z1]], 0.018, 6, railRgba);
  addTube(pool, [[x0, yBase + 0.14, z0], [x1, yBase + 0.14, z1]], 0.02, 6, railRgba);

  // Main structural posts
  const nPosts = Math.max(2, postsCount);
  for (let i = 0; i < nPosts; i++) {
    const t = i / (nPosts - 1);
    const px = x0 + dx * t;
    const pz = z0 + dz * t;
    addBox(pool, px, yBase + height * 0.5, pz, 0.06, height, 0.06, shadeColor(railRgba, 0.92));
    addBox(pool, px, yBase + 0.02, pz, 0.12, 0.04, 0.12, shadeColor(railRgba, 0.85));
  }

  // Dense vertical balusters
  const balCount = Math.max(2, Math.floor(len / 0.22));
  for (let i = 1; i < balCount; i++) {
    const t = i / balCount;
    const bx = x0 + dx * t;
    const bz = z0 + dz * t;
    addCyl(pool, bx, yBase + 0.14, bz, 0.011, 0.011, height * 0.72, 6, shadeColor(railRgba, 1.04), {
      capTop: false,
      capBottom: false,
    });
  }
}

/**
 * Helper to add a clean architectural concrete planter with layered warm foliage.
 */
function addPlanterWithShrubs(concPool, leafPool, cx, y0, cz, sx, sz, h, seed, concCol, soilCol, leafCol) {
  // Planter box walls (hollow top rim)
  addBox(concPool, cx, y0 + h * 0.5, cz, sx, h, sz, concCol);
  // Top coping lip
  const lip = 0.08;
  addBox(concPool, cx, y0 + h + 0.03, cz + sz * 0.5 - lip * 0.5, sx + 0.08, 0.06, lip, shadeColor(concCol, 1.08));
  addBox(concPool, cx, y0 + h + 0.03, cz - sz * 0.5 + lip * 0.5, sx + 0.08, 0.06, lip, shadeColor(concCol, 1.08));
  addBox(concPool, cx + sx * 0.5 - lip * 0.5, y0 + h + 0.03, cz, lip, 0.06, sz, shadeColor(concCol, 1.06));
  addBox(concPool, cx - sx * 0.5 + lip * 0.5, y0 + h + 0.03, cz, lip, 0.06, sz, shadeColor(concCol, 1.06));
  // Soil bed
  addBox(concPool, cx, y0 + h + 0.015, cz, sx - lip * 2.1, 0.03, sz - lip * 2.1, soilCol);

  // Sculpted foliage clusters
  const n = Math.max(2, Math.round((sx * sz) * 1.1));
  for (let i = 0; i < n; i++) {
    const ox = (hash01(i * 3 + 1, seed) - 0.5) * (sx - 0.6);
    const oz = (hash01(i * 3 + 2, seed) - 0.5) * (sz - 0.6);
    const rx = 0.28 + hash01(i * 3 + 3, seed) * 0.26;
    const ry = 0.22 + hash01(i * 3 + 4, seed) * 0.22;
    const rz = 0.28 + hash01(i * 3 + 5, seed) * 0.24;
    const tone = 0.85 + hash01(i * 3 + 6, seed) * 0.30;
    addSphere(leafPool, cx + ox, y0 + h + ry * 0.85, cz + oz, rx, ry, rz, 6, 8, shadeColor(leafCol, tone));
  }
}

/**
 * Helper to add a small stylized tree inside an off-asphalt sidewalk pit.
 */
function addSidewalkTree(woodPool, leafPool, cx, y0, cz, height, seed, barkCol, leafCol) {
  const trunkH = height * 0.45;
  const rBot = clamp(height * 0.04, 0.12, 0.24);
  addCyl(woodPool, cx, y0, cz, rBot, rBot * 0.6, trunkH, 8, barkCol, { rings: 2 });

  const boughs = 4;
  for (let b = 0; b < boughs; b++) {
    const ang = (Math.PI * 2 * b) / boughs + hash01(b, seed) * 0.5;
    const reach = height * (0.20 + hash01(b + 10, seed) * 0.10);
    const ex = cx + Math.cos(ang) * reach;
    const ez = cz + Math.sin(ang) * reach;
    const ey = y0 + trunkH + height * 0.22;
    addTube(
      woodPool,
      [[cx, y0 + trunkH * 0.78, cz], [cx + Math.cos(ang) * reach * 0.5, y0 + trunkH + 0.3, cz + Math.sin(ang) * reach * 0.5], [ex, ey, ez]],
      rBot * 0.34,
      5,
      shadeColor(barkCol, 0.94)
    );
    const r = height * (0.17 + hash01(b + 20, seed) * 0.06);
    addSphere(leafPool, ex, ey + r * 0.25, ez, r * 1.15, r * 0.78, r * 1.05, 6, 8, shadeColor(leafCol, 0.88 + hash01(b + 30, seed) * 0.24));
  }
  const crownR = height * 0.22;
  addSphere(leafPool, cx, y0 + height * 0.80, cz, crownR * 1.25, crownR * 0.80, crownR * 1.15, 6, 8, shadeColor(leafCol, 1.05));
}

function buildI57() {
  const entry = loadQueueEntry(SHARD_ID);
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${SHARD_ID}_Root`;
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

  const scene = new GltfSceneBuilder(`${SHARD_ID}_Estacion_Mi_Macro_Periferico_Vallarta_Anden`);

  // Palette (strictly warm zero-blue OLED accents from WORK_QUEUE.json)
  const colLightConc = hexToLinear(entry.paletteHexes[0]); // #D9D4CC
  const colMidConc = hexToLinear(entry.paletteHexes[1]);   // #8A847C
  const colDarkSteel = hexToLinear(entry.paletteHexes[2]); // #4A4642
  const colOrange = hexToLinear(entry.paletteHexes[3]);    // #FF6B00
  const colAmber = hexToLinear(entry.paletteHexes[4]);     // #FFB74D
  const colGreen = hexToLinear(entry.paletteHexes[5]);     // #2D6A4F
  const colAccent = hexToLinear(entry.uiAccentHex);        // #D8914E

  const colWarmWood = hexToLinear("#A87143");
  const colSoil = hexToLinear("#564334");
  const colBark = hexToLinear("#4E3828");
  const colRoofMembrane = hexToLinear("#9A8E80");
  const colGlassWarm = hexToLinear("#C9B8A3", 0.34);
  const colDarkTrim = hexToLinear("#322F2C");

  // PBR Materials
  const matLightConc = scene.addMaterial("Concrete_Light", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const matMidConc = scene.addMaterial("Concrete_Mid", { roughnessFactor: 0.88, metallicFactor: 0.03 });
  const matSteel = scene.addMaterial("Steel_Charcoal", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matOrange = scene.addMaterial("Accent_MiMacro_Orange", { roughnessFactor: 0.38, metallicFactor: 0.25 });
  const matWood = scene.addMaterial("Timber_Warm", { roughnessFactor: 0.72, metallicFactor: 0.02 });
  const matGreen = scene.addMaterial("Botanical_Green", { roughnessFactor: 0.82, metallicFactor: 0.0 });
  const matGlass = scene.addMaterial("Skylight_Warm_Glass", {
    baseColorFactor: [0.95, 0.90, 0.82, 0.36],
    roughnessFactor: 0.14,
    metallicFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("LED_Warm_Amber_Cove", {
    baseColorFactor: [1.0, 0.78, 0.42, 1.0],
    emissiveFactor: [0.98, 0.62, 0.20],
    roughnessFactor: 0.25,
    metallicFactor: 0.05,
  });

  // Core station dimensions: 44m (X) x 14m (Y) x 38m (Z)
  const floorTopY = 0.08;
  const curbY = 0.16;
  const wallZ = 15.6;   // Main facade planes at z = +/-15.6 (sidewalks extend out to +/-19.0)
  const wallX = 20.6;   // East/West wall planes at x = +/-20.6 (sidewalks extend out to +/-22.0)
  const portalW = 6.4;  // Wide open North/South portals (x in [-3.2, +3.2])
  const portalH = 4.6;  // Clear height (y from floorTopY to 4.68)
  const sidePortalW = 5.2; // East/West portals (z in [-2.6, +2.6])
  const sidePortalH = 4.2;
  const wallH = 9.4;    // Exterior perimeter cornice height

  const childNodeIndices = [];

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const concL = createPrimPool(grp, matLightConc, "floor_conc_l");
    const concM = createPrimPool(grp, matMidConc, "floor_conc_m");
    const orange = createPrimPool(grp, matOrange, "floor_orange");
    const steel = createPrimPool(grp, matSteel, "floor_steel");
    const amber = createPrimPool(grp, matAmberGlow, "floor_amber");

    // Solid grounding base slab under entire interior footprint (Y = 0.000 to 0.06)
    addBox(concM, 0, 0.03, 0, 44.0, 0.06, 38.0, shadeColor(colMidConc, 0.72), { aoStrength: 0.2 });

    // Detailed interior terrazzo floor tile grid (X: -20.5..20.5, Z: -15.5..15.5)
    const tileNx = 20;
    const tileNz = 16;
    const tx0 = -20.5;
    const tz0 = -15.5;
    const tileW = 41.0 / tileNx;
    const tileD = 31.0 / tileNz;
    for (let ix = 0; ix < tileNx; ix++) {
      for (let iz = 0; iz < tileNz; iz++) {
        const cx = tx0 + (ix + 0.5) * tileW;
        const cz = tz0 + (iz + 0.5) * tileD;
        const isMainAisle = Math.abs(cx) < 3.2 || Math.abs(cz) < 2.6;
        const checker = (ix + iz) % 2 === 0;
        const varF = 0.94 + hash01(ix * 31 + iz, 4.2) * 0.09;
        const base = isMainAisle
          ? shadeColor(colLightConc, checker ? 1.04 : 0.98)
          : shadeColor(checker ? colLightConc : colMidConc, varF * (checker ? 0.96 : 1.08));
        addBeveledSlab(concL, cx, 0.0, cz, tileW - 0.04, floorTopY, tileD - 0.04, base, 0.015, {
          aoStrength: 0.14,
        });
      }
    }

    // Axial warm-orange directional guideway strips from entrance_main through hall
    for (const sx of [-3.35, 3.35]) {
      addBox(orange, sx, floorTopY + 0.006, 0, 0.16, 0.012, 30.8, colOrange, { skipBottom: true });
    }
    for (const sz of [-2.75, 2.75]) {
      addBox(orange, 0, floorTopY + 0.006, sz, 40.6, 0.012, 0.14, colOrange, { skipBottom: true });
    }

    // Boarding platform yellow/amber tactile warning paver strips along North & South flanks
    for (const zEdge of [-13.4, 13.4]) {
      addBox(orange, -11.8, floorTopY + 0.006, zEdge, 16.0, 0.012, 0.42, colAmber, { skipBottom: true });
      addBox(orange, 11.8, floorTopY + 0.006, zEdge, 16.0, 0.012, 0.42, colAmber, { skipBottom: true });
      addTactileRow(orange, -19.4, -4.2, zEdge, floorTopY, 34, shadeColor(colAmber, 1.06));
      addTactileRow(orange, 4.2, 19.4, zEdge, floorTopY, 34, shadeColor(colAmber, 1.06));
    }

    // Recessed drainage steel grates running East-West outside boarding edges
    for (const zGrate of [-16.15, 16.15]) {
      for (let i = -18; i <= 18; i += 2) {
        if (Math.abs(i) < 3.6) continue;
        addBox(steel, i, 0.068, zGrate, 1.85, 0.02, 0.28, colDarkTrim, { skipBottom: true });
        for (let s = -3; s <= 3; s++) {
          addBox(steel, i + s * 0.24, 0.082, zGrate, 0.08, 0.008, 0.24, colDarkSteel, { skipBottom: true });
        }
      }
    }

    // Exterior raised 0.16m concrete banquetas (sidewalk aprons) around +Z and -Z fronts
    for (const side of [1, -1]) {
      const zApronCenter = side * 17.45;
      // Left & right raised banqueta wings (leaving central 6.4m ramp flush at entry threshold)
      addBeveledSlab(concM, -12.6, 0.0, zApronCenter, 18.8, curbY, 3.1, colMidConc, 0.04);
      addBeveledSlab(concM, 12.6, 0.0, zApronCenter, 18.8, curbY, 3.1, colMidConc, 0.04);
      // Center entry apron threshold (gently sloped/stepped flush at 0.08 -> 0.06)
      addBeveledSlab(concL, 0, 0.0, zApronCenter, 6.8, floorTopY, 3.1, shadeColor(colLightConc, 1.02), 0.025);
      // Beveled curb lip along outer street edge (z = +/-19.0)
      addBox(concL, -12.6, curbY * 0.5, side * 18.92, 18.8, curbY, 0.16, shadeColor(colLightConc, 0.92));
      addBox(concL, 12.6, curbY * 0.5, side * 18.92, 18.8, curbY, 0.16, shadeColor(colLightConc, 0.92));
      // Tactile wheelchair curb ramps flanking the central portal
      for (const rx of [-3.65, 3.65]) {
        addBox(orange, rx, floorTopY + 0.008, side * 18.35, 0.8, 0.016, 0.9, colAmber, { skipBottom: true });
        addTactileRow(orange, rx - 0.3, rx + 0.3, side * 18.35, floorTopY, 4, colOrange);
      }
      // Low illuminated floor strips leading into the portal
      addBox(amber, -3.1, floorTopY + 0.008, side * 16.5, 0.12, 0.016, 3.8, colAmber, { skipBottom: true });
      addBox(amber, 3.1, floorTopY + 0.008, side * 16.5, 0.12, 0.016, 3.8, colAmber, { skipBottom: true });
    }

    // Exterior raised 0.16m banquetas along East (+X) and West (-X) edges
    for (const side of [1, -1]) {
      const xApronCenter = side * 21.3;
      addBeveledSlab(concM, xApronCenter, 0.0, -9.3, 1.4, curbY, 13.4, colMidConc, 0.03);
      addBeveledSlab(concM, xApronCenter, 0.0, 9.3, 1.4, curbY, 13.4, colMidConc, 0.03);
      addBeveledSlab(concL, xApronCenter, 0.0, 0, 1.4, floorTopY, 5.4, shadeColor(colLightConc, 1.01), 0.02);
      addTactileRow(orange, side * 21.0, side * 21.6, -2.9, floorTopY, 3, colAmber);
      addTactileRow(orange, side * 21.0, side * 21.6, 2.9, floorTopY, 3, colAmber);
    }

    childNodeIndices.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const concL = createPrimPool(grp, matLightConc, "wall_conc_l");
    const concM = createPrimPool(grp, matMidConc, "wall_conc_m");
    const steel = createPrimPool(grp, matSteel, "wall_steel");
    const orange = createPrimPool(grp, matOrange, "wall_orange");
    const wood = createPrimPool(grp, matWood, "wall_wood");
    const glass = createPrimPool(grp, matGlass, "wall_glass");

    // Helper for North/South facades (split around x in [-3.2, +3.2] open portal!)
    for (const side of [1, -1]) {
      const z = side * wallZ;
      const wallThick = 0.65;

      // Left & Right solid corner walls (x in [-20.6..-3.2] and [+3.2..+20.6])
      for (const sx of [-1, 1]) {
        const wingCx = sx * ((20.6 + portalW * 0.5) * 0.5);
        const wingW = 20.6 - portalW * 0.5; // 17.4m each side

        // Solid concrete dado plinth (y = 0.08 .. 1.35)
        addBox(concM, wingCx, 0.72, z, wingW, 1.28, wallThick + 0.14, shadeColor(colMidConc, 0.90));
        // Chamfered coping cap on dado
        addBox(concL, wingCx, 1.40, z, wingW + 0.08, 0.10, wallThick + 0.24, colLightConc);

        // Two-bay recessed BRT screen door openings + masonry piers per wing
        const bayOffsets = [sx * 7.6, sx * 15.2];
        for (const bx of bayOffsets) {
          // Glazed screen wall panel with orange header band
          addBox(glass, bx, 2.85, z, 4.4, 2.8, 0.08, colGlassWarm);
          addBox(steel, bx, 2.85, z, 0.10, 2.85, 0.14, colDarkSteel);
          addBox(steel, bx - 1.1, 2.85, z, 0.07, 2.85, 0.12, colDarkSteel);
          addBox(steel, bx + 1.1, 2.85, z, 0.07, 2.85, 0.12, colDarkSteel);
          addBox(orange, bx, 4.32, z + side * 0.10, 4.5, 0.22, 0.12, colOrange);
          // Sill frame
          addBox(steel, bx, 1.46, z, 4.5, 0.10, 0.16, colDarkSteel);
        }

        // Solid concrete piers between glazed bays & at corners
        for (const px of [sx * 4.3, sx * 11.4, sx * 19.0]) {
          const pw = Math.abs(px) > 17 ? 3.2 : 2.8;
          addBox(concL, px, 4.75, z, pw, 6.6, wallThick, colLightConc);
          // Vertical architectural wood acoustic slats on interior face
          const zSlat = z - side * (wallThick * 0.5 + 0.04);
          const nSlats = 5;
          for (let s = 0; s < nSlats; s++) {
            const ox = (s - (nSlats - 1) * 0.5) * 0.36;
            addBox(wood, px + ox, 3.8, zSlat, 0.12, 4.4, 0.08, shadeColor(colWarmWood, 0.92 + (s % 2) * 0.12));
          }
          // Subtle reveal trim bands on exterior
          addBox(concM, px, 3.2, z + side * (wallThick * 0.5 + 0.04), pw + 0.06, 0.16, 0.08, colMidConc);
          addBox(concM, px, 6.4, z + side * (wallThick * 0.5 + 0.04), pw + 0.06, 0.16, 0.08, colMidConc);
        }

        // Upper clerestory louver ventilation panels (y = 4.6 .. 8.0)
        addLouverPanel(steel, sx * 7.6, 4.55, z, 4.4, 3.35, 0.32, "x", 9, shadeColor(colDarkSteel, 1.15), colDarkTrim);
        addLouverPanel(steel, sx * 15.2, 4.55, z, 4.4, 3.35, 0.32, "x", 9, shadeColor(colDarkSteel, 1.15), colDarkTrim);

        // Continuous upper spandrel beam & cornice above wings (y = 7.9 .. 9.4)
        addBox(concL, wingCx, 8.65, z, wingW, 1.5, wallThick + 0.08, shadeColor(colLightConc, 0.96));
        addBox(orange, wingCx, 8.08, z + side * (wallThick * 0.5 + 0.08), wingW, 0.24, 0.12, colOrange);
        addBox(concM, wingCx, 9.46, z, wingW + 0.16, 0.22, wallThick + 0.36, shadeColor(colMidConc, 1.06));
      }

      // Upper transom / lintel ONLY above the open portal (y = 4.68 .. 9.4) — NEVER blocking y < 4.68!
      addBox(concL, 0, 7.04, z, portalW + 0.4, 4.72, wallThick + 0.08, colLightConc);
      addLouverPanel(steel, 0, 5.15, z, portalW - 0.8, 2.55, 0.36, "x", 7, shadeColor(colDarkSteel, 1.12), colDarkTrim);
      addBox(orange, 0, 8.08, z + side * (wallThick * 0.5 + 0.08), portalW + 0.5, 0.24, 0.12, colOrange);
      addBox(concM, 0, 9.46, z, portalW + 0.5, 0.22, wallThick + 0.36, shadeColor(colMidConc, 1.06));

      // Molded cornice profile across the entire North/South roofline
      concL.get(160).addCorniceProfile(0, 9.0, z + side * (wallThick * 0.5), 41.8, 0.42, null, colLightConc, {
        height: 0.45,
        yaw: side > 0 ? 0 : Math.PI,
      });
    }

    // East (+X) and West (-X) end walls (split around z in [-2.6, +2.6] open portal!)
    for (const side of [1, -1]) {
      const x = side * wallX;
      const wallThick = 0.65;

      for (const sz of [-1, 1]) {
        const wingCz = sz * ((15.6 + sidePortalW * 0.5) * 0.5); // +/-9.1
        const wingL = 15.6 - sidePortalW * 0.5; // 13.0m each side

        // Dado plinth
        addBox(concM, x, 0.72, wingCz, wallThick + 0.14, 1.28, wingL, shadeColor(colMidConc, 0.90));
        addBox(concL, x, 1.40, wingCz, wallThick + 0.24, 0.10, wingL + 0.08, colLightConc);

        // Masonry piers
        for (const pz of [sz * 4.2, sz * 13.2]) {
          addBox(concL, x, 4.75, pz, wallThick, 6.6, 3.2, colLightConc);
          addBox(wood, x - side * (wallThick * 0.5 + 0.04), 3.6, pz, 0.08, 4.0, 2.2, colWarmWood);
        }

        // Glazed clerestory louver bays between piers
        addLouverPanel(steel, x, 4.55, sz * 8.7, 5.8, 3.35, 0.34, "z", 9, shadeColor(colDarkSteel, 1.15), colDarkTrim);
        addBox(glass, x, 2.85, sz * 8.7, 0.08, 2.8, 5.7, colGlassWarm);
        for (const bz of [sz * 6.8, sz * 8.7, sz * 10.6]) {
          addBox(steel, x, 2.85, bz, 0.14, 2.85, 0.09, colDarkSteel);
        }
        addBox(orange, x + side * 0.10, 4.32, sz * 8.7, 0.12, 0.22, 5.8, colOrange);

        // Upper spandrel & cornice
        addBox(concL, x, 8.65, wingCz, wallThick + 0.08, 1.5, wingL, shadeColor(colLightConc, 0.96));
        addBox(orange, x + side * (wallThick * 0.5 + 0.08), 8.08, wingCz, 0.12, 0.24, wingL, colOrange);
        addBox(concM, x, 9.46, wingCz, wallThick + 0.36, 0.22, wingL + 0.16, shadeColor(colMidConc, 1.06));
      }

      // Upper transom / lintel ONLY above East/West portal (y = 4.28 .. 9.4)
      addBox(concL, x, 6.84, 0, wallThick + 0.08, 5.12, sidePortalW + 0.4, colLightConc);
      addLouverPanel(steel, x, 4.85, 0, sidePortalW - 0.6, 2.65, 0.36, "z", 7, shadeColor(colDarkSteel, 1.12), colDarkTrim);
      addBox(orange, x + side * (wallThick * 0.5 + 0.08), 8.08, 0, 0.12, 0.24, sidePortalW + 0.5, colOrange);
      addBox(concM, x, 9.46, 0, wallThick + 0.36, 0.22, sidePortalW + 0.5, shadeColor(colMidConc, 1.06));
    }

    childNodeIndices.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open walkable +Z portal, sculpted jambs, marquee canopy)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const concL = createPrimPool(grp, matLightConc, "ent_conc_l");
    const steel = createPrimPool(grp, matSteel, "ent_steel");
    const orange = createPrimPool(grp, matOrange, "ent_orange");
    const wood = createPrimPool(grp, matWood, "ent_wood");
    const amber = createPrimPool(grp, matAmberGlow, "ent_amber");
    const green = createPrimPool(grp, matGreen, "ent_green");

    const zFront = wallZ; // +15.6
    const halfW = portalW * 0.5; // 3.2

    // Sculpted flanking jamb piers framing the open 6.4m x 4.6m portal
    for (const sx of [-1, 1]) {
      const px = sx * (halfW + 0.48);
      // Plinth base
      addBox(concL, px, 0.65, zFront + 0.28, 1.08, 1.30, 1.25, shadeColor(colMidConc, 0.90));
      // Tall stepped pilaster shaft
      addBox(concL, px, 3.0, zFront + 0.22, 0.92, 4.2, 1.08, colLightConc);
      // Inner steel jamb reveal liner
      addBox(steel, sx * (halfW + 0.04), floorTopY + portalH * 0.5, zFront, 0.10, portalH, 0.88, colDarkSteel);
      // Orange vertical wayfinding stripe on front pilaster
      addBox(orange, px, 2.7, zFront + 0.78, 0.22, 3.2, 0.06, colOrange);
      // Protective exterior sidewalk bollards flanking the ramp (never blocking portal!)
      for (const bz of [17.3, 18.2]) {
        addCyl(steel, sx * 4.25, curbY, bz, 0.11, 0.09, 0.88, 10, colDarkSteel);
        addBox(amber, sx * 4.25, curbY + 0.76, bz, 0.20, 0.07, 0.20, colAmber);
      }
    }

    // Deep cantilevered marquee canopy projecting to z = +18.9
    addBox(steel, 0, 4.88, zFront + 1.65, 9.2, 0.28, 3.3, colDarkSteel);
    // Warm slatted timber soffit beneath canopy
    const nSlats = 12;
    for (let i = 0; i < nSlats; i++) {
      const sz = zFront + 0.25 + (i / (nSlats - 1)) * 2.85;
      addBox(wood, 0, 4.71, sz, 8.6, 0.06, 0.12, shadeColor(colWarmWood, 0.94 + (i % 2) * 0.08));
    }
    // Bold Mi Macro orange fascia header band
    addBox(orange, 0, 5.18, zFront + 3.24, 9.4, 0.44, 0.16, colOrange);
    // Warm amber linear glow strip under front canopy lip
    addBox(amber, 0, 4.70, zFront + 3.12, 8.4, 0.06, 0.12, colAmber);
    // Twin diagonal tension tie rods holding marquee from upper wall
    for (const sx of [-3.8, -1.6, 1.6, 3.8]) {
      addTube(steel, [[sx, 4.98, zFront + 2.85], [sx, 7.65, zFront + 0.35]], 0.042, 8, colDarkSteel);
      addSphere(steel, sx, 4.98, zFront + 2.85, 0.09, 0.09, 0.09, 6, 8, colDarkTrim);
    }

    // Sculpted station signage bar above portal lintel
    addBox(steel, 0, 5.65, zFront + 3.26, 5.6, 0.52, 0.14, colDarkTrim);
    addBox(amber, 0, 5.65, zFront + 3.34, 4.8, 0.14, 0.04, colAmber);
    // Minimal green Jalisco transit badge icon on left of sign bar
    addBox(green, -2.25, 5.65, zFront + 3.34, 0.34, 0.32, 0.05, colGreen);

    // Sidewalk corner tree pits / planters (strictly off-asphalt, outside portal clearance!)
    addPlanterWithShrubs(concL, green, -7.8, curbY, 17.6, 3.2, 1.2, 0.48, 11, colMidConc, colSoil, colGreen);
    addPlanterWithShrubs(concL, green, 7.8, curbY, 17.6, 3.2, 1.2, 0.48, 29, colMidConc, colSoil, colGreen);
    addSidewalkTree(wood, green, -16.2, curbY, 17.5, 4.6, 101, colBark, colGreen);
    addSidewalkTree(wood, green, 16.2, curbY, 17.5, 4.8, 202, colBark, colGreen);

    // Interior recessed threshold vestibule mat at y = 0.08..0.096 (flush, walkable)
    addBox(steel, 0, floorTopY + 0.008, zFront - 1.2, 5.6, 0.016, 2.2, colDarkTrim, { skipBottom: true });

    childNodeIndices.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const concL = createPrimPool(grp, matLightConc, "col_conc_l");
    const concM = createPrimPool(grp, matMidConc, "col_conc_m");
    const steel = createPrimPool(grp, matSteel, "col_steel");
    const orange = createPrimPool(grp, matOrange, "col_orange");

    const colXs = [-17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5];
    const colZs = [-11.8, 11.8];

    // Monumental fluted concrete-and-steel colonnade columns
    for (const cx of colXs) {
      for (const cz of colZs) {
        // Stepped square concrete plinth base
        addBox(concM, cx, floorTopY + 0.25, cz, 0.96, 0.50, 0.96, shadeColor(colMidConc, 0.88));
        addBox(concL, cx, floorTopY + 0.58, cz, 0.80, 0.16, 0.80, colLightConc);
        // Primary fluted cylindrical column shaft
        addCyl(concL, cx, floorTopY + 0.66, cz, 0.34, 0.30, 5.4, 16, colLightConc, {
          flutes: 12,
          fluteDepth: 0.06,
          rings: 2,
        });
        // Steel collar rings & orange identity stripe
        addBox(steel, cx, 1.95, cz, 0.72, 0.14, 0.72, colDarkSteel);
        addBox(orange, cx, 2.15, cz, 0.70, 0.18, 0.70, colOrange);
        addBox(steel, cx, 6.18, cz, 0.78, 0.22, 0.78, colDarkSteel);
        // Upper steel extension to roof truss springline
        addCyl(steel, cx, 6.28, cz, 0.26, 0.24, 3.85, 12, colDarkSteel);
        // Impost capital block
        addBox(steel, cx, 10.18, cz, 0.88, 0.32, 0.88, shadeColor(colDarkSteel, 1.08));

        // Diagonal Y-branching steel strut bracing up toward the central vault
        const dirIn = cz > 0 ? -1 : 1;
        addTube(
          steel,
          [[cx, 6.8, cz], [cx, 9.8, cz + dirIn * 2.2]],
          0.11,
          8,
          colDarkSteel
        );
      }

      // Grand transverse spanning arch uniting North & South columns across the hall
      addArch(steel, cx, 9.2, 0, 24.4, 3.85, 0.38, 0.42, 18, colDarkSteel, {
        yaw: Math.PI * 0.5,
        spandrel: false,
        keystone: false,
      });
      // Lower horizontal steel tension tie-rod with central turnbuckle ring
      addTube(steel, [[cx, 9.25, -11.4], [cx, 9.25, 11.4]], 0.055, 8, shadeColor(colDarkSteel, 1.15));
      addCyl(orange, cx, 9.10, 0, 0.14, 0.14, 0.30, 10, colOrange);
      // Vertical hanger rods from arch crown to tie rod
      for (const hz of [-7.5, -3.8, 0, 3.8, 7.5]) {
        const arcH = 3.45 * Math.sqrt(Math.max(0.05, 1.0 - (hz / 12.2) ** 2));
        addCyl(steel, cx, 9.25, hz, 0.03, 0.03, arcH, 6, shadeColor(colDarkSteel, 1.2));
      }
    }

    // Longitudinal arcade arches along North & South colonnades
    for (const cz of colZs) {
      for (let i = 0; i < colXs.length - 1; i++) {
        const mx = (colXs[i] + colXs[i + 1]) * 0.5;
        const span = colXs[i + 1] - colXs[i]; // 5.0m
        addArch(concL, mx, 6.2, cz, span, 2.35, 0.46, 0.32, 14, shadeColor(colLightConc, 0.96), {
          spandrel: false,
          keystone: true,
        });
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const concL = createPrimPool(grp, matLightConc, "mez_conc_l");
    const concM = createPrimPool(grp, matMidConc, "mez_conc_m");
    const steel = createPrimPool(grp, matSteel, "mez_steel");
    const orange = createPrimPool(grp, matOrange, "mez_orange");
    const wood = createPrimPool(grp, matWood, "mez_wood");
    const glass = createPrimPool(grp, matGlass, "mez_glass");

    const mezY = 5.0;
    const mezThick = 0.36;

    // Main mezzanine overpass deck running along North side (z in [-13.4 .. -6.8], x in [-18.5 .. +18.5])
    addBeveledSlab(concL, 0, mezY - mezThick, -10.1, 37.0, mezThick, 6.6, colLightConc, 0.04);
    // Steel fascia edge beam & orange transit accent strip
    addBox(steel, 0, mezY - mezThick * 0.5, -6.78, 37.2, mezThick + 0.08, 0.16, colDarkSteel);
    addBox(orange, 0, mezY - 0.12, -6.68, 37.2, 0.14, 0.06, colOrange);

    // Side balcony spurs on East and West flanks (clear of central portal & atrium!)
    for (const sx of [-1, 1]) {
      addBeveledSlab(concL, sx * 16.2, mezY - mezThick, 2.0, 5.2, mezThick, 17.8, shadeColor(colLightConc, 0.98), 0.03);
      addBox(steel, sx * 13.6, mezY - mezThick * 0.5, 2.0, 0.16, mezThick + 0.08, 17.9, colDarkSteel);
      addBox(orange, sx * 13.5, mezY - 0.12, 2.0, 0.06, 0.14, 17.9, colOrange);
      // Support steel struts under balcony spurs
      for (const sz of [-2.0, 5.5]) {
        addCyl(steel, sx * 14.2, floorTopY, sz, 0.16, 0.16, mezY - mezThick - floorTopY, 10, colDarkSteel);
        addBox(concM, sx * 14.2, floorTopY + 0.18, sz, 0.48, 0.36, 0.48, colMidConc);
      }
      // Guardrails along inner edge of balcony spurs
      addRailSpan(steel, sx * 13.7, -6.7, sx * 13.7, 10.6, mezY, 1.12, 6, colDarkSteel, colWarmWood);
      addRailSpan(steel, sx * 13.7, 10.6, sx * 18.7, 10.6, mezY, 1.12, 3, colDarkSteel, colWarmWood);
    }

    // Continuous front guardrail along main mezzanine edge (leaving stair entry openings at x = +/-11.0!)
    addRailSpan(steel, -9.6, -6.85, 9.6, -6.85, mezY, 1.12, 9, colDarkSteel, colWarmWood);
    addRailSpan(steel, -18.4, -6.85, -12.4, -6.85, mezY, 1.12, 4, colDarkSteel, colWarmWood);
    addRailSpan(steel, 12.4, -6.85, 18.4, -6.85, mezY, 1.12, 4, colDarkSteel, colWarmWood);

    // Subtle glass balustrade infill along center span
    addBox(glass, 0, mezY + 0.52, -6.85, 19.0, 0.78, 0.05, colGlassWarm);

    // Two wide open staircases rising from concourse (y = 0.08) to mezzanine (y = 5.0)
    for (const sx of [-1, 1]) {
      const stairX = sx * 11.0;
      const stairW = 2.6;
      const zStart = 2.8;   // Ground landing edge
      const zEnd = -6.8;    // Connects cleanly into mezzanine edge
      const totalRise = mezY - floorTopY;
      const steps = 22;
      const stepRise = totalRise / steps;
      const stepRun = (zStart - zEnd) / steps;

      for (let i = 0; i < steps; i++) {
        const yStep = floorTopY + (i + 1) * stepRise;
        const zStep = zStart - (i + 0.5) * stepRun;
        // Solid beveled tread
        addBox(concM, stairX, yStep - stepRise * 0.5, zStep, stairW, stepRise * 0.92, stepRun + 0.04, colMidConc);
        // Warm orange safety nosing strip
        addBox(orange, stairX, yStep - 0.015, zStep + stepRun * 0.48, stairW - 0.08, 0.03, 0.06, colOrange);
      }

      // Twin sloped steel stringers & handrails
      for (const sideS of [-1, 1]) {
        const rx = stairX + sideS * (stairW * 0.5 + 0.06);
        addTube(
          steel,
          [[rx, floorTopY + 0.15, zStart + 0.15], [rx, mezY - 0.05, zEnd - 0.1]],
          0.11,
          8,
          colDarkSteel
        );
        addTube(
          wood,
          [[rx, floorTopY + 1.05, zStart + 0.15], [rx, mezY + 1.05, zEnd - 0.1]],
          0.038,
          8,
          colWarmWood
        );
        // Stair handrail vertical posts
        for (let p = 0; p <= 6; p++) {
          const t = p / 6;
          const pz = zStart + (zEnd - zStart) * t;
          const py = floorTopY + (mezY - floorTopY) * t;
          addCyl(steel, rx, py + 0.06, pz, 0.025, 0.025, 0.98, 6, colDarkSteel);
        }
      }
      // Mid-span support column under stair stringer
      addCyl(steel, stairX, floorTopY, (zStart + zEnd) * 0.5, 0.18, 0.18, totalRise * 0.48, 10, colDarkSteel);
    }

    // Compact glass elevator shaft on West flank of mezzanine (x = -18.6, z = -10.0)
    {
      const ex = -18.6;
      const ez = -10.0;
      const eh = 7.4;
      for (const dx of [-1.1, 1.1]) {
        for (const dz of [-1.1, 1.1]) {
          addBox(steel, ex + dx, floorTopY + eh * 0.5, ez + dz, 0.16, eh, 0.16, colDarkSteel);
        }
      }
      addBox(steel, ex, floorTopY + eh, ez, 2.38, 0.24, 2.38, colDarkSteel);
      addBox(orange, ex, floorTopY + eh - 0.16, ez + 1.22, 2.4, 0.22, 0.06, colOrange);
      addBox(glass, ex, floorTopY + eh * 0.5, ez - 1.1, 2.1, eh - 0.2, 0.05, colGlassWarm);
      addBox(glass, ex - 1.1, floorTopY + eh * 0.5, ez, 0.05, eh - 0.2, 2.1, colGlassWarm);
      addBox(glass, ex + 1.1, floorTopY + 3.4, ez, 0.05, 4.4, 2.1, colGlassWarm);
      // Elevator cab silhouette inside shaft
      addBox(concL, ex, floorTopY + 1.35, ez, 1.8, 2.5, 1.8, shadeColor(colLightConc, 0.85));
    }

    childNodeIndices.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const concM = createPrimPool(grp, matMidConc, "roof_conc_m");
    const steel = createPrimPool(grp, matSteel, "roof_steel");
    const orange = createPrimPool(grp, matOrange, "roof_orange");
    const glass = createPrimPool(grp, matGlass, "roof_glass");
    const wood = createPrimPool(grp, matWood, "roof_wood");

    // Outer coffered ceiling roof wings (North & South of central barrel skylight)
    for (const side of [1, -1]) {
      const zWing = side * 11.4;
      addBox(concM, 0, 9.72, zWing, 42.4, 0.36, 10.6, shadeColor(colRoofMembrane, 0.96));
      // Warm timber acoustic baffle slats suspended inside roof wing bays
      for (let bx = -18; bx <= 18; bx += 2.0) {
        addBox(wood, bx, 9.38, zWing, 0.14, 0.22, 9.6, shadeColor(colWarmWood, 0.88 + hash01(bx, side) * 0.14));
      }
      // Rooftop perimeter parapet wall (y = 9.9 .. 10.55)
      addBox(concM, 0, 10.22, side * 16.55, 42.6, 0.68, 0.42, colMidConc);
      addBox(orange, 0, 10.58, side * 16.55, 42.7, 0.10, 0.50, colOrange);
    }

    // Dramatic central barrel-vaulted skylight monitor (x in [-20..+20], z in [-6.1..+6.1], y = 9.7..13.85)
    const archCount = 15;
    const xStart = -19.6;
    const xEnd = 19.6;
    const zHalf = 6.1;
    const vaultRise = 4.0;
    const segs = 16;

    // Longitudinal ridge beam & side curb beams
    addBox(steel, 0, 9.75 + vaultRise, 0, 40.2, 0.32, 0.36, colDarkSteel);
    for (const sz of [-zHalf, zHalf]) {
      addBox(steel, 0, 9.82, sz, 40.8, 0.36, 0.38, colDarkSteel);
    }

    // Curved steel skylight mullion ribs + translucent glass vault segments
    for (let i = 0; i < archCount; i++) {
      const x = xStart + (i / (archCount - 1)) * (xEnd - xStart);
      const pts = [];
      for (let s = 0; s <= segs; s++) {
        const a = (Math.PI * s) / segs;
        pts.push([x, 9.82 + Math.sin(a) * vaultRise, Math.cos(a) * zHalf]);
      }
      addTube(steel, pts, 0.12, 8, colDarkSteel);

      // Sun-shading horizontal brise-soleil louver bars across skylight vault
      if (i < archCount - 1) {
        const xNext = xStart + ((i + 1) / (archCount - 1)) * (xEnd - xStart);
        const xm = (x + xNext) * 0.5;
        const dx = xNext - x;
        for (let s = 0; s < segs; s++) {
          const a0 = (Math.PI * s) / segs;
          const a1 = (Math.PI * (s + 1)) / segs;
          const z0 = Math.cos(a0) * zHalf;
          const y0 = 9.82 + Math.sin(a0) * vaultRise;
          const z1 = Math.cos(a1) * zHalf;
          const y1 = 9.82 + Math.sin(a1) * vaultRise;
          const mb = glass.get(4);
          mb.addFlatQuad(
            [x, y0, z0],
            [xNext, y0, z0],
            [xNext, y1, z1],
            [x, y1, z1],
            colGlassWarm,
            { aoStrength: 0.08 }
          );
          // Every 2nd ring gets an exterior shade purlin bar
          if (s % 2 === 1) {
            addBox(steel, xm, y0 + 0.08, z0, dx + 0.05, 0.08, 0.14, shadeColor(colDarkSteel, 1.1));
          }
        }
      }
    }

    // Gable glazed skylight end caps at East (+20) and West (-20)
    for (const sx of [-19.6, 19.6]) {
      for (let m = -4; m <= 4; m += 2) {
        const mz = m * 1.1;
        const mh = vaultRise * Math.sqrt(Math.max(0.02, 1.0 - (mz / zHalf) ** 2));
        addBox(steel, sx, 9.82 + mh * 0.5, mz, 0.14, mh, 0.12, colDarkSteel);
      }
    }

    // Rooftop mechanical detail: screened HVAC enclosures & solar water/PV arrays on North/South wings
    for (const rx of [-12.5, 12.5]) {
      addBox(steel, rx, 10.45, -12.2, 4.6, 1.1, 2.8, shadeColor(colDarkSteel, 0.96));
      addLouverPanel(steel, rx, 9.95, -10.8, 4.4, 0.95, 0.14, "x", 5, colMidConc, colDarkTrim);
      addBox(concM, rx, 11.02, -12.2, 4.8, 0.10, 3.0, colMidConc);
      // Angled solar panel rack on South wing
      addBox(steel, rx, 10.35, 12.2, 5.2, 0.12, 2.4, colDarkTrim);
      for (let p = -2; p <= 2; p++) {
        addBox(steel, rx + p * 1.02, 10.46, 12.2, 0.94, 0.06, 2.2, shadeColor(colDarkSteel, 0.72));
        addBox(orange, rx + p * 1.02, 10.49, 13.28, 0.94, 0.04, 0.06, colOrange);
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const concM = createPrimPool(grp, matMidConc, "fix_conc_m");
    const steel = createPrimPool(grp, matSteel, "fix_steel");
    const orange = createPrimPool(grp, matOrange, "fix_orange");
    const wood = createPrimPool(grp, matWood, "fix_wood");
    const green = createPrimPool(grp, matGreen, "fix_green");
    const amber = createPrimPool(grp, matAmberGlow, "fix_amber");

    // Sculpted station waiting benches along East and West waiting bays (leaving central 6.4m clear!)
    const benchCoords = [
      [-15.5, 6.2], [-9.5, 6.2], [9.5, 6.2], [15.5, 6.2],
      [-15.5, -3.5], [15.5, -3.5],
    ];
    for (const [bx, bz] of benchCoords) {
      // Cast steel curved leg frames
      for (const lx of [-1.2, 0, 1.2]) {
        addBox(steel, bx + lx, floorTopY + 0.22, bz, 0.08, 0.44, 0.62, colDarkSteel);
        addBox(steel, bx + lx, floorTopY + 0.02, bz, 0.18, 0.04, 0.72, colDarkTrim);
        // Divider armrest
        addBox(steel, bx + lx, floorTopY + 0.60, bz, 0.05, 0.06, 0.56, shadeColor(colDarkSteel, 1.15));
        addBox(steel, bx + lx, floorTopY + 0.52, bz + 0.24, 0.05, 0.18, 0.05, colDarkSteel);
      }
      // Slatted warm timber seat planks
      for (let s = 0; s < 5; s++) {
        const sz = bz - 0.24 + s * 0.12;
        addBox(wood, bx, floorTopY + 0.46, sz, 2.8, 0.05, 0.09, shadeColor(colWarmWood, 0.92 + (s % 2) * 0.1));
      }
      // Angled backrest slats
      for (let s = 0; s < 3; s++) {
        addBox(wood, bx, floorTopY + 0.64 + s * 0.12, bz - 0.28 - s * 0.03, 2.8, 0.08, 0.05, shadeColor(colWarmWood, 0.96));
      }
    }

    // Fare-gate / Turnstile banks set neatly on flanks (central portal route wide open!)
    for (const sx of [-1, 1]) {
      for (const tz of [10.6, -10.6]) {
        const baseX = sx * 6.8;
        for (let g = 0; g < 4; g++) {
          const gx = baseX + sx * g * 1.02;
          addBox(steel, gx, floorTopY + 0.50, tz, 0.24, 1.0, 1.35, colDarkSteel);
          addBox(steel, gx, floorTopY + 1.02, tz, 0.28, 0.08, 1.38, shadeColor(colDarkSteel, 1.18));
          // Orange/amber card reader pad & status arrow
          addBox(orange, gx, floorTopY + 1.06, tz + 0.48, 0.16, 0.03, 0.18, colOrange);
          addBox(amber, gx, floorTopY + 0.72, tz + 0.69, 0.10, 0.10, 0.04, colAmber);
          // Retracted pivoting paddle wing
          if (g < 3) {
            addBox(orange, gx + sx * 0.26, floorTopY + 0.58, tz, 0.34, 0.52, 0.04, colAccent);
          }
        }
      }
    }

    // Ticket vending kiosks ("Recarga Mi Movilidad") tucked against interior piers
    for (const [kx, kz, faceZ] of [[-11.4, 14.3, -1], [11.4, 14.3, -1], [-11.4, -14.3, 1], [11.4, -14.3, 1]]) {
      addBox(steel, kx, floorTopY + 1.05, kz, 1.1, 2.1, 0.65, colDarkSteel);
      addBox(orange, kx, floorTopY + 1.98, kz + faceZ * 0.34, 1.14, 0.26, 0.08, colOrange);
      addBox(amber, kx, floorTopY + 1.38, kz + faceZ * 0.34, 0.72, 0.48, 0.04, colAmber);
      addBox(concM, kx, floorTopY + 0.92, kz + faceZ * 0.40, 0.85, 0.08, 0.26, colLightConc);
    }

    // Digital arrival display totems & overhead hanging route signs
    for (const [dx, dz] of [[-5.6, 5.2], [5.6, 5.2], [-5.6, -5.2], [5.6, -5.2]]) {
      addBox(steel, dx, floorTopY + 1.35, dz, 0.96, 2.7, 0.28, colDarkSteel);
      addBox(orange, dx, floorTopY + 2.55, dz, 1.0, 0.28, 0.32, colOrange);
      addBox(amber, dx, floorTopY + 2.12, dz + 0.15, 0.78, 0.22, 0.04, colAmber);
      addBox(amber, dx, floorTopY + 2.12, dz - 0.15, 0.78, 0.22, 0.04, colAmber);
      addBox(concM, dx, floorTopY + 0.10, dz, 1.18, 0.20, 0.56, colMidConc);
    }

    // Overhead suspended directional signs hanging from steel cables
    for (const [sx, sz, sy] of [[0, 6.2, 6.4], [0, -5.0, 6.4], [-10.0, 0, 6.4], [10.0, 0, 6.4]]) {
      addBox(steel, sx, sy, sz, 4.4, 0.62, 0.24, colDarkTrim);
      addBox(orange, sx, sy + 0.24, sz + 0.13, 4.42, 0.14, 0.04, colOrange);
      addBox(orange, sx, sy + 0.24, sz - 0.13, 4.42, 0.14, 0.04, colOrange);
      addBox(amber, sx, sy - 0.05, sz + 0.13, 3.6, 0.18, 0.03, colAmber);
      addBox(amber, sx, sy - 0.05, sz - 0.13, 3.6, 0.18, 0.03, colAmber);
      addTube(steel, [[sx - 1.8, sy + 0.31, sz], [sx - 1.8, 9.25, sz]], 0.022, 6, colDarkSteel);
      addTube(steel, [[sx + 1.8, sy + 0.31, sz], [sx + 1.8, 9.25, sz]], 0.022, 6, colDarkSteel);
    }

    // Interior corner planter troughs with Jalisco greenery
    addPlanterWithShrubs(concM, green, -18.2, floorTopY, 6.8, 2.2, 1.1, 0.58, 33, colMidConc, colSoil, colGreen);
    addPlanterWithShrubs(concM, green, 18.2, floorTopY, 6.8, 2.2, 1.1, 0.58, 44, colMidConc, colSoil, colGreen);
    addPlanterWithShrubs(concM, green, -18.2, floorTopY, -3.6, 2.2, 1.1, 0.58, 55, colMidConc, colSoil, colGreen);
    addPlanterWithShrubs(concM, green, 18.2, floorTopY, -3.6, 2.2, 1.1, 0.58, 66, colMidConc, colSoil, colGreen);

    // Recycling / waste bins near stairs
    for (const [tx, tz] of [[-13.4, 3.2], [13.4, 3.2]]) {
      for (let b = 0; b < 2; b++) {
        const bx = tx + b * 0.58;
        addCyl(steel, bx, floorTopY, tz, 0.22, 0.24, 0.88, 10, colDarkSteel);
        addBox(b === 0 ? green : orange, bx, floorTopY + 0.88, tz, 0.48, 0.08, 0.48, b === 0 ? colGreen : colOrange);
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const amber = createPrimPool(grp, matAmberGlow, "cove_amber");
    const steel = createPrimPool(grp, matSteel, "cove_steel");

    // Continuous recessed indirect lighting coves along skylight monitor edges
    for (const sz of [-5.85, 5.85]) {
      addBox(steel, 0, 9.60, sz, 39.2, 0.16, 0.34, colDarkTrim);
      addBox(amber, 0, 9.52, sz, 38.8, 0.08, 0.18, colAmber);
    }

    // Perimeter soffit warm amber wall-wash coves
    for (const sz of [-15.05, 15.05]) {
      addBox(steel, 0, 8.95, sz, 39.6, 0.14, 0.24, colDarkTrim);
      addBox(amber, 0, 8.88, sz, 39.2, 0.08, 0.12, colAmber);
    }
    for (const sx of [-19.95, 19.95]) {
      addBox(steel, sx, 8.95, 0, 0.24, 0.14, 29.8, colDarkTrim);
      addBox(amber, sx, 8.88, 0, 0.12, 0.08, 29.4, colAmber);
    }

    // Mezzanine underside linear amber fascia coves
    addBox(amber, 0, 4.62, -6.92, 36.4, 0.07, 0.14, colAmber);
    for (const sx of [-13.68, 13.68]) {
      addBox(amber, sx, 4.62, 2.0, 0.14, 0.07, 17.2, colAmber);
    }

    // Suspended architectural linear pendant fixtures hanging on twin steel cables
    for (const px of [-15.0, -10.0, -5.0, 0.0, 5.0, 10.0, 15.0]) {
      for (const pz of [-2.8, 2.8]) {
        const py = 7.95;
        addBox(steel, px, py + 0.06, pz, 2.8, 0.10, 0.24, colDarkSteel);
        addBox(amber, px, py - 0.01, pz, 2.68, 0.06, 0.16, colAmber);
        addTube(steel, [[px - 1.1, py + 0.11, pz], [px - 1.1, 9.65, pz]], 0.018, 6, colDarkSteel);
        addTube(steel, [[px + 1.1, py + 0.11, pz], [px + 1.1, 9.65, pz]], 0.018, 6, colDarkSteel);
      }
    }

    // Warm vertical amber sconces on primary colonnade columns
    for (const cx of [-17.5, -12.5, -7.5, -2.5, 2.5, 7.5, 12.5, 17.5]) {
      for (const cz of [-11.8, 11.8]) {
        const faceDir = cz > 0 ? -1 : 1;
        addBox(steel, cx, 3.65, cz + faceDir * 0.36, 0.22, 1.35, 0.10, colDarkTrim);
        addBox(amber, cx, 3.65, cz + faceDir * 0.42, 0.10, 1.15, 0.06, colAmber);
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Root node (no mesh, all required parts + entrance_main as children)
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

  // Output GLB & manifest.json
  const glbPath = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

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
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [
      rootName,
      "Walkable_Floor_Slab_Y0",
      "Perimeter_Walls_With_Open_Portals",
      "entrance_main",
      "Structural_Columns_And_Arches",
      "Mezzanine_And_Stair_Core",
      "Skylight_Or_Ceiling_Ribs",
      "Interior_Displays_Benches_Fixtures",
      "Warm_Amber_Lighting_Coves",
    ],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: wallZ,
        widthM: portalW,
        heightM: portalH,
        hollowDepthM: 8.0,
      },
    ],
    stats,
  };

  const manifestPath = path.resolve(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  console.log(
    `[${SHARD_ID}] Built ${entry.glbFile} -> ${stats.triangles} tris, ${stats.vertices} verts, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`
  );
}

buildI57();
