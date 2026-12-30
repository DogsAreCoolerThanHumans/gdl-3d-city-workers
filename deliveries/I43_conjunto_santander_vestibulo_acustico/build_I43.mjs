#!/usr/bin/env node
/**
 * Wave-7 Interior Shard Builder: I43
 * Conjunto Santander Vestibulo Acustico (Periferico Norte Belenes, Zapopan)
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
const SHARD_ID = "I43";
const BUILDER_NAME = "build_I43.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Periferico Norte Belenes";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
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

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const grid = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      grid[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = grid[iv * (nu + 1) + iu];
      const pu0 = grid[iv * (nu + 1) + iu0];
      const pu1 = grid[iv * (nu + 1) + iu1];
      const pv0 = grid[iv0 * (nu + 1) + iu];
      const pv1 = grid[iv1 * (nu + 1) + iu];
      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const h = Math.max(0, p[1] - groundY);
      const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.6));
      const dShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const col = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shadeColor(col, clamp(gFade * dShade, 0.28, 1.06))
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

/**
 * Add a sculpted box rotated by yaw around Y axis; skips degenerate zero-size boxes.
 */
function putBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 1e-4 || sy < 1e-4 || sz < 1e-4) return;
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/**
 * Add an extruded curved slab/deck segment between two radial arcs on the XZ plane.
 */
function addArcSlab(pool, cx, cz, rIn, rOut, yBot, yTop, ang0, ang1, segs, rgba, opts = {}) {
  const n = Math.max(4, segs);
  const mb = pool.get(n * 24 + 16);
  const xPt = (r, a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a0 = ang0 + ((ang1 - ang0) * i) / n;
    const a1 = ang0 + ((ang1 - ang0) * (i + 1)) / n;
    const iB0 = xPt(rIn, a0, yBot);
    const iB1 = xPt(rIn, a1, yBot);
    const oB0 = xPt(rOut, a0, yBot);
    const oB1 = xPt(rOut, a1, yBot);
    const iT0 = xPt(rIn, a0, yTop);
    const iT1 = xPt(rIn, a1, yTop);
    const oT0 = xPt(rOut, a0, yTop);
    const oT1 = xPt(rOut, a1, yTop);
    mb.addFlatQuad(iT0, oT0, oT1, iT1, rgba, opts); // top
    mb.addFlatQuad(oB0, iB0, iB1, oB1, shadeColor(rgba, 0.80), opts); // bottom
    mb.addFlatQuad(oB0, oB1, oT1, oT0, shadeColor(rgba, 0.94), opts); // outer
    mb.addFlatQuad(iB1, iB0, iT0, iT1, shadeColor(rgba, 0.90), opts); // inner
    if (i === 0) mb.addFlatQuad(iB0, oB0, oT0, iT0, shadeColor(rgba, 0.88), opts);
    if (i === n - 1) mb.addFlatQuad(oB1, iB1, iT1, oT1, shadeColor(rgba, 0.88), opts);
  }
}

/**
 * Add an architectural bench with curved/slatted parota timber seat and bronze legs.
 */
function addAcousticBench(poolWood, poolMetal, cx, cz, yaw, length, colWood, colWoodHi, colBronze) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  const slats = 6;
  const seatD = 0.62;
  const slatW = seatD / slats;
  for (let i = 0; i < slats; i++) {
    const lz = -seatD * 0.5 + (i + 0.5) * slatW;
    const [wx, wz] = xf(0, lz);
    const shade = i === 0 || i === slats - 1 ? 0.90 : 1.0 + (i % 2) * 0.04;
    putBox(poolWood, wx, 0.46, wz, length, 0.065, slatW * 0.78, shadeColor(colWoodHi, shade), { yaw });
  }
  // Curved backrest rail strip on +lz side? Keep low sculptural backless gallery bench for sightlines
  const legs = Math.max(2, Math.round(length / 1.4) + 1);
  for (let i = 0; i < legs; i++) {
    const lx = -length * 0.42 + (length * 0.84 * i) / (legs - 1);
    const [wx, wz] = xf(lx, 0);
    putBox(poolMetal, wx, 0.22, wz, 0.09, 0.40, seatD * 0.78, colBronze, { yaw });
    putBox(poolMetal, wx, 0.04, wz, 0.14, 0.04, seatD * 0.92, colBronze, { yaw });
  }
  // Longitudinal tie beam
  const [tx, tz] = xf(0, 0);
  putBox(poolWood, tx, 0.39, tz, length * 0.88, 0.08, 0.22, colWood, { yaw });
}

/**
 * Add an open monumental acoustic staircase rising from startZ to endZ between y0 and y1.
 */
function addMonumentalStair(poolWood, poolMetal, poolLight, cx, startZ, endZ, width, y0, y1, steps) {
  const dz = endZ - startZ;
  const dy = y1 - y0;
  const stepZ = dz / steps;
  const stepY = dy / steps;
  const treadD = Math.abs(stepZ) * 1.18;
  const treadH = 0.095;
  const halfW = width * 0.5;

  const colParota = hexToLinear("#8C6D4F");
  const colParotaDark = hexToLinear("#694F38");
  const colBronze = hexToLinear("#383430");
  const colBrass = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");

  // Individual cantilevered treads + riser nosing + subtle amber edge glow
  for (let i = 0; i < steps; i++) {
    const ty = y0 + (i + 0.5) * stepY;
    const tz = startZ + (i + 0.5) * stepZ;
    const c = i % 2 === 0 ? colParota : shadeColor(colParota, 1.05);
    putBox(poolWood, cx, ty, tz, width, treadH, treadD, c);
    // Recessed riser shadow strip (clamped cleanly above Y=0.0)
    const riserH = Math.min(stepY * 0.65, Math.max(0.02, ty - 0.04));
    const riserY = Math.max(0.04 + riserH * 0.5, ty - stepY * 0.45);
    putBox(poolMetal, cx, riserY, tz - Math.sign(stepZ) * (treadD * 0.36), width * 0.92, riserH, 0.05, colParotaDark);
    if (i % 2 === 0) {
      putBox(poolLight, cx, ty + 0.032, tz - Math.sign(stepZ) * (treadD * 0.48), width * 0.88, 0.018, 0.024, colAmber, { aoStrength: 0.0 });
    }
  }

  // Twin sloped box stringers (clamped above Y=0.14 so radius 0.14 never dips below Y=0.0)
  const len = Math.hypot(dz, dy);
  const slopePts = [];
  const railPtsL = [];
  const railPtsR = [];
  const segs = 12;
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    const pz = startZ + dz * t;
    const py = y0 + dy * t;
    slopePts.push([cx, Math.max(0.16, py - 0.16), pz]);
    railPtsL.push([cx - halfW - 0.06, py + 1.02, pz]);
    railPtsR.push([cx + halfW + 0.06, py + 1.02, pz]);
  }
  const mbStr = poolMetal.get(segs * 16 + 64);
  mbStr.addTube(slopePts.map(([x, y, z]) => [x - width * 0.34, y, z]), 0.14, 8, colBronze);
  mbStr.addTube(slopePts.map(([x, y, z]) => [x + width * 0.34, y, z]), 0.14, 8, colBronze);
  mbStr.addTube(railPtsL, 0.042, 8, colBrass);
  mbStr.addTube(railPtsR, 0.042, 8, colBrass);

  // Stanchions and mid rails
  for (let k = 0; k <= steps; k += 2) {
    const t = k / steps;
    const pz = startZ + dz * t;
    const py = y0 + dy * t;
    for (const side of [-1, 1]) {
      const sx = cx + side * (halfW + 0.06);
      putBox(poolMetal, sx, py + 0.51, pz, 0.045, 1.02, 0.045, colBronze);
    }
  }
  // Low mid safety cable tubes
  for (const frac of [0.35, 0.65]) {
    const midL = railPtsL.map(([x, y, z]) => [x, y - 1.02 + frac, z]);
    const midR = railPtsR.map(([x, y, z]) => [x, y - 1.02 + frac, z]);
    poolMetal.get(192).addTube(midL, 0.016, 6, colBrass);
    poolMetal.get(192).addTube(midR, 0.016, 6, colBrass);
  }
  void len;
}

/**
 * Add an exterior streetlamp strictly placed outside the walkway.
 */
function addPlazaStreetlamp(poolMetal, poolLight, x, z, h = 5.4, colBronze, colAmber) {
  const mbM = poolMetal.get(160);
  mbM.addCylinder(x, 0.16, z, 0.20, 0.12, 0.55, 12, colBronze);
  mbM.addCylinder(x, 0.71, z, 0.09, 0.065, h - 0.71, 12, colBronze);
  mbM.addRing(x, h - 0.14, z, 0.12, 0.36, 0.16, 16, colBronze);
  mbM.addCylinder(x, h, z, 0.38, 0.08, 0.22, 16, shadeColor(colBronze, 1.08));
  poolLight.get(64).addCylinder(x, h - 0.26, z, 0.16, 0.24, 0.14, 14, colAmber, { aoStrength: 0.0 });
}

function buildI43() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I43_Conjunto_Santander_Vestibulo_Acustico");

  // Strictly Zero-Blue Warm Architectural PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Belenes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: false,
  });
  const matLimestone = scene.addMaterial("Cantera_Calida_Santander", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matParotaWood = scene.addMaterial("Parota_Acustica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.50,
    doubleSided: true,
  });
  const matBronzeDark = scene.addMaterial("Bronce_Oscuro_Arquitectonico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.28,
    doubleSided: false,
  });
  const matBrassAccent = scene.addMaterial("Laton_Cepillado_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
    doubleSided: false,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Acustico", {
    baseColorFactor: [0.46, 0.37, 0.27, 0.72],
    metallicFactor: 0.18,
    roughnessFactor: 0.08,
    doubleSided: true,
    alphaMode: "BLEND",
  });
  const matBotanical = scene.addMaterial("Vegetacion_Jade_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Cove_OLED_Ambar_Calido", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.98, 0.54, 0.12],
    doubleSided: true,
  });

  // Palette directly derived from WORK_QUEUE.json paletteHexes + warm accents
  const colIvory = hexToLinear("#EDE6DA");
  const colCantera = hexToLinear("#C7B8A1");
  const colParota = hexToLinear("#8C6D4F");
  const colParotaHi = hexToLinear("#A88460");
  const colParotaDark = hexToLinear("#5C432D");
  const colBasalt = hexToLinear("#383430");
  const colAsphalt = hexToLinear("#2C2926");
  const colBrass = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7B57");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#E0A030");

  // Layout (strictly matching dimensionsM: 44x14x38m, minY = 0.0000, maxY = 14.0000)
  // Parcel X: [-22, +22], Z: [-19, +19]
  // Building envelope X: [-19.5, +19.5] (39m), Z: [-15.5, +13.0] (28.5m)
  // +Z main facade plane at Z = +13.0 (wall inner face at Z = +12.4)
  // entrance_main centered at (0, 0, +13.0), hollow opening 6.4m W x 4.8m H, depth >= 10m!

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (exact minY = 0.0000)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matTravertine, "floor_travertine");
    const poolStone = createPrimPool(grp, matLimestone, "floor_plaza_stone");
    const poolDark = createPrimPool(grp, matBronzeDark, "floor_basalt");
    const poolBrass = createPrimPool(grp, matBrassAccent, "floor_brass_inlays");
    const poolTac = createPrimPool(grp, matLimestone, "floor_tactile");

    // Full parcel base slab resting strictly at Y = 0.0000..0.0360
    putBox(poolDark, 0, 0.018, 0, 44.0, 0.036, 38.0, colAsphalt, { groundY: 0.0 });

    // Belenes roadway asphalt band along +Z edge (Z: +16.0..+19.0) with subtle crown
    addParametricPatch(
      poolDark,
      44,
      10,
      (u, v) => [-22.0 + u * 44.0, 0.038 + 0.014 * Math.sin(v * Math.PI), 16.0 + v * 3.0],
      (u, v) => shadeColor(colAsphalt, 0.94 + 0.08 * Math.sin(u * Math.PI * 12) * Math.cos(v * Math.PI * 4)),
      { uvScaleU: 16, uvScaleV: 2 }
    );

    // Crosswalk zebra stripes on Belenes roadway aligned with entrance_main
    for (let i = -3; i <= 3; i++) {
      putBox(poolFloor, i * 1.15, 0.044, 17.4, 0.56, 0.012, 2.2, colIvory);
    }

    // Raised 0.16m concrete banquetas (plaza sidewalks) around perimeter, leaving central entry flush
    // Front +Z left & right banqueta wings (X: -22..-4.4 and +4.4..+22, Z: +13.0..+16.0)
    for (const side of [-1, 1]) {
      const cx = side * 13.2;
      putBox(poolStone, cx, 0.08, 14.5, 17.6, 0.16, 3.0, colCantera);
      // Beveled curb lip facing street
      putBox(poolStone, cx, 0.145, 15.96, 17.6, 0.03, 0.12, shadeColor(colIvory, 0.94));
      // Tactile yellow wheelchair warning strip near entry ramp
      for (let t = 0; t < 8; t++) {
        putBox(poolTac, side * (4.7 + t * 0.28), 0.165, 15.55, 0.16, 0.014, 0.42, colTactile);
      }
      // Subtle sloped curb ramp transition toward center entry
      putBox(poolStone, side * 4.15, 0.06, 14.6, 0.52, 0.08, 2.6, shadeColor(colCantera, 0.96));
    }
    // Side & rear raised sidewalks (0.16m)
    for (const side of [-1, 1]) {
      putBox(poolStone, side * 20.75, 0.08, -2.5, 2.5, 0.16, 31.0, colCantera);
      // Curb strip along outer edge
      putBox(poolStone, side * 21.92, 0.145, -2.5, 0.16, 0.03, 31.0, shadeColor(colIvory, 0.92));
    }
    putBox(poolStone, 0, 0.08, -17.25, 44.0, 0.16, 3.5, colCantera);

    // Central flush entry plaza walk (X: -4.4..+4.4, Z: +13.0..+16.0) cleanly at Y = 0.04m
    putBox(poolFloor, 0, 0.022, 14.5, 8.8, 0.044, 3.0, shadeColor(colIvory, 0.96));

    // Main interior walkable travertine floor slab (39.0m x 28.5m, top at Y = 0.040m)
    putBox(poolFloor, 0, 0.020, -1.25, 39.0, 0.040, 28.5, colIvory);

    // Acoustic terrazzo paver grid inlays inside vestibule (subtle brass divider bands)
    for (let x = -18; x <= 18; x += 3) {
      putBox(poolBrass, x, 0.041, -1.25, 0.045, 0.004, 27.6, shadeColor(colBrass, 0.92));
    }
    for (let z = -14; z <= 12; z += 3.25) {
      putBox(poolBrass, 0, 0.041, z, 37.8, 0.004, 0.045, shadeColor(colBrass, 0.92));
    }

    // Concentric acoustic brass floor medallion at center of atrium (0, -1.2)
    for (const [rIn, rOut] of [[1.4, 1.56], [3.2, 3.38], [5.4, 5.56]]) {
      poolBrass.get(256).addRing(0, 0.040, -1.2, rIn, rOut, 0.006, 48, colBrass);
    }
    // Warm darker basalt border frame inside perimeter walls
    for (const side of [-1, 1]) {
      putBox(poolDark, side * 18.6, 0.041, -1.25, 0.95, 0.005, 27.8, colBasalt);
      putBox(poolDark, 0, 0.041, side === 1 ? 11.7 : -14.2, 36.2, 0.005, 0.85, colBasalt);
    }
    // Clear walkable central runner inlaid in warm sand limestone straight through entrance_main
    putBox(poolStone, 0, 0.041, 2.0, 4.6, 0.004, 22.0, shadeColor(colCantera, 1.08));

    // Detailed curved paver ripples on exterior plaza forecourt flanks
    for (const side of [-1, 1]) {
      addParametricPatch(
        poolFloor,
        24,
        6,
        (u, v) => [side * (4.6 + u * 15.0), 0.162 + 0.003 * Math.sin(u * Math.PI * 10), 13.2 + v * 2.2],
        (u, v) => shadeColor(colIvory, 0.90 + 0.08 * ((Math.floor(u * 12) + Math.floor(v * 3)) % 2)),
        { uvScaleU: 8, uvScaleV: 2 }
      );
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matLimestone, "walls_limestone");
    const poolIvory = createPrimPool(grp, matTravertine, "walls_travertine");
    const poolWood = createPrimPool(grp, matParotaWood, "walls_parota_baffles");
    const poolBronze = createPrimPool(grp, matBronzeDark, "walls_bronze_mullions");
    const poolGlass = createPrimPool(grp, matWarmGlass, "walls_glass_curtain");

    const wallH = 12.6;
    const wallT = 0.6;
    const zF = 12.7;   // +Z front wall center (outer +13.0, inner +12.4)
    const zB = -15.2;  // -Z back wall center (outer -15.5, inner -14.9)
    const xE = 19.2;   // +X east wall center (outer +19.5, inner +18.9)
    const xW = -19.2;  // -X west wall center

    // Helper: segmented horizontal wall along X with open portals
    const buildWallX = (cz, portals, isFront) => {
      // Lower band (0..4.8m) split cleanly around every portal
      const sorted = [...portals].sort((a, b) => a.cx - b.cx);
      let cursor = -19.5;
      for (const p of sorted) {
        const p0 = p.cx - p.w * 0.5;
        const p1 = p.cx + p.w * 0.5;
        if (p0 > cursor + 0.05) {
          const segW = p0 - cursor;
          const segCx = (cursor + p0) * 0.5;
          putBox(poolWall, segCx, 2.4, cz, segW, 4.8, wallT, colCantera);
          // Wainscot basalt baseboard
          putBox(poolBronze, segCx, 0.25, cz + (isFront ? 0.31 : -0.31), segW, 0.48, 0.06, colBasalt);
          putBox(poolBronze, segCx, 0.25, cz + (isFront ? -0.31 : 0.31), segW, 0.48, 0.06, colBasalt);
        }
        // Transom wall strictly ABOVE the portal opening (p.h..4.8) if portal shorter than 4.8m
        if (p.h < 4.78) {
          const th = 4.8 - p.h;
          putBox(poolWall, p.cx, p.h + th * 0.5, cz, p.w, th, wallT, colCantera);
        }
        // Sculpted portal jamb trim liners (stay clear of opening)
        for (const s of [-1, 1]) {
          putBox(poolBronze, p.cx + s * (p.w * 0.5 + 0.10), p.h * 0.5, cz, 0.20, p.h, wallT + 0.14, colBasalt);
        }
        cursor = p1;
      }
      if (cursor < 19.5 - 0.05) {
        const segW = 19.5 - cursor;
        const segCx = (cursor + 19.5) * 0.5;
        putBox(poolWall, segCx, 2.4, cz, segW, 4.8, wallT, colCantera);
        putBox(poolBronze, segCx, 0.25, cz + (isFront ? 0.31 : -0.31), segW, 0.48, 0.06, colBasalt);
        putBox(poolBronze, segCx, 0.25, cz + (isFront ? -0.31 : 0.31), segW, 0.48, 0.06, colBasalt);
      }

      // Upper facade band: Y = 4.8..12.6
      if (isFront) {
        // Horizontal spandrel beam at 4.8..5.6
        putBox(poolIvory, 0, 5.2, cz, 39.0, 0.8, wallT + 0.16, colIvory);
        // Tall recessed warm amber curtain wall glass across central spans + limestone piers
        const pierXs = [-19.0, -14.8, -10.2, -5.2, 5.2, 10.2, 14.8, 19.0];
        for (const px of pierXs) {
          putBox(poolWall, px, 8.6, cz, 1.0, 6.4, wallT + 0.35, colCantera);
        }
        // Curtain glass spanning [-14.3, +14.3] slightly recessed
        for (let bx = -13.6; bx <= 13.6; bx += 2.72) {
          putBox(poolGlass, bx, 8.45, cz - 0.08, 2.48, 5.7, 0.08, [0.46, 0.37, 0.27, 0.65], { aoStrength: 0.15 });
          // Vertical bronze mullions + parota acoustic sun fins
          putBox(poolBronze, bx - 1.28, 8.45, cz + 0.06, 0.14, 5.85, 0.28, colBasalt);
          putBox(poolWood, bx, 8.45, cz + 0.42, 0.14, 5.7, 0.56, colParota);
        }
        putBox(poolBronze, 14.88, 8.45, cz + 0.06, 0.14, 5.85, 0.28, colBasalt);
        // Horizontal transom rails
        for (const gy of [7.1, 9.2]) {
          putBox(poolBronze, 0, gy, cz + 0.08, 30.0, 0.12, 0.24, colBasalt);
        }
        // Solid end bays above portals
        for (const s of [-1, 1]) {
          putBox(poolWall, s * 17.15, 8.5, cz, 4.7, 6.2, wallT, colCantera);
          // Sculpted exterior acoustic vertical stone fins
          for (let k = 0; k < 5; k++) {
            putBox(poolWood, s * (15.4 + k * 0.85), 8.5, cz + 0.45, 0.20, 5.8, 0.38, colParotaHi);
          }
        }
        // Upper crown entablature & cornice (Y = 11.4..12.6)
        putBox(poolIvory, 0, 12.0, cz, 39.2, 1.2, wallT + 0.22, colIvory);
        poolIvory.get(160).addCorniceProfile(0, 12.4, cz + 0.30, 39.6, 0.55, null, colIvory, { height: 0.48 });
      } else {
        // Rear (-Z) solid acoustic auditorium wall with rich undulating timber louver fins
        putBox(poolWall, 0, 8.7, cz, 39.0, 7.8, wallT, shadeColor(colCantera, 0.94));
        putBox(poolIvory, 0, 12.0, cz, 39.2, 1.2, wallT + 0.20, colIvory);
        // Interior acoustic timber undulating wave louvers along -Z inner face
        const louverCount = 56;
        for (let i = 0; i < louverCount; i++) {
          const lx = -17.6 + (35.2 * i) / (louverCount - 1);
          const wave = 0.22 + 0.28 * Math.sin(i * 0.26) + 0.12 * Math.cos(i * 0.52);
          const c = i % 3 === 0 ? colParotaHi : colParota;
          putBox(poolWood, lx, 8.6, cz + 0.32 + wave * 0.5, 0.20, 6.2, wave, c);
        }
      }
    };

    // +Z Front Wall: TRUE OPEN center entrance_main (6.4m W x 4.8m H) + 2 flanking side portals (3.2m W x 3.8m H)
    buildWallX(zF, [
      { cx: -11.5, w: 3.2, h: 3.8 },
      { cx: 0.0, w: 6.4, h: 4.8 },
      { cx: 11.5, w: 3.2, h: 3.8 },
    ], true);

    // -Z Rear Wall: Open grand auditorium portal (5.6m W x 4.4m H) + 2 side hall portals (3.0m W x 3.6m H)
    buildWallX(zB, [
      { cx: -12.0, w: 3.0, h: 3.6 },
      { cx: 0.0, w: 5.6, h: 4.4 },
      { cx: 12.0, w: 3.0, h: 3.6 },
    ], false);

    // East (+X) and West (-X) perimeter walls with open center portals (4.0m W x 4.0m H)
    for (const side of [-1, 1]) {
      const cx = side * 19.2;
      // Split lower wall around Z in [-3.2, +0.8] (center Z = -1.2, width 4.0m)
      putBox(poolWall, cx, 2.4, 6.9, wallT, 4.8, 12.2, colCantera);
      putBox(poolWall, cx, 2.4, -9.35, wallT, 4.8, 12.3, colCantera);
      // Transom strictly above portal (4.0..4.8)
      putBox(poolWall, cx, 4.4, -1.2, wallT, 0.8, 4.0, colCantera);
      // Bronze portal jambs
      for (const zs of [-1, 1]) {
        putBox(poolBronze, cx, 2.0, -1.2 + zs * 2.1, wallT + 0.14, 4.0, 0.22, colBasalt);
      }
      // Upper wall with recessed clerestory glazing strip (Y = 9.4..11.2)
      putBox(poolWall, cx, 7.1, -1.25, wallT, 4.6, 28.5, colCantera);
      putBox(poolIvory, cx, 11.9, -1.25, wallT + 0.18, 1.4, 28.8, colIvory);
      // Clerestory warm amber glass band
      putBox(poolGlass, cx, 10.3, -1.25, 0.10, 1.8, 27.6, [0.46, 0.37, 0.27, 0.65], { aoStrength: 0.15 });
      for (let gz = -14.0; gz <= 11.5; gz += 2.55) {
        putBox(poolBronze, cx, 10.3, gz, wallT + 0.08, 1.85, 0.14, colBasalt);
      }
      // Sculpted sinusoidal acoustic wood wall baffles on interior face
      const baffleCount = 36;
      for (let i = 0; i < baffleCount; i++) {
        const bz = -14.0 + (25.5 * i) / (baffleCount - 1);
        const depth = 0.20 + 0.30 * Math.sin(i * 0.35 + side) * Math.sin(i * 0.18);
        const dAbs = Math.max(0.16, Math.abs(depth) + 0.12);
        const bx = cx - side * (0.30 + dAbs * 0.5);
        putBox(poolWood, bx, 7.15, bz, dAbs, 4.1, 0.24, i % 2 === 0 ? colParota : colParotaHi);
      }
      // Exterior vertical architectural stone pilasters along East/West facades
      for (let gz = -13.5; gz <= 11.0; gz += 4.9) {
        putBox(poolIvory, cx + side * 0.42, 6.2, gz, 0.36, 12.2, 0.65, colIvory);
      }
    }

    // Perimeter roof parapet ring (Y = 12.6..13.25)
    for (const zP of [zF + 0.05, zB - 0.05]) {
      putBox(poolIvory, 0, 12.92, zP, 39.4, 0.65, 0.55, shadeColor(colIvory, 0.96));
      putBox(poolBronze, 0, 13.27, zP, 39.6, 0.06, 0.66, colBasalt);
    }
    for (const xP of [xE + 0.05, xW - 0.05]) {
      putBox(poolIvory, xP, 12.92, -1.25, 0.55, 0.65, 28.9, shadeColor(colIvory, 0.96));
      putBox(poolBronze, xP, 13.27, -1.25, 0.66, 0.06, 29.1, colBasalt);
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal at X=0, Z=+13.0, 6.4m W x 4.8m H)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolIvory = createPrimPool(grp, matTravertine, "ent_travertine");
    const poolWood = createPrimPool(grp, matParotaWood, "ent_parota");
    const poolBronze = createPrimPool(grp, matBronzeDark, "ent_bronze");
    const poolBrass = createPrimPool(grp, matBrassAccent, "ent_brass");
    const poolLight = createPrimPool(grp, matWarmOled, "ent_lights");

    // Monumental flared exterior portico piers framing X = ±3.2..±4.1 (opening strictly clear!)
    for (const side of [-1, 1]) {
      putBox(poolIvory, side * 3.85, 2.75, 13.85, 1.30, 5.5, 1.75, colIvory);
      putBox(poolBrass, side * 3.24, 2.40, 13.75, 0.09, 4.8, 1.55, colBrass);
      // Inner vestibule sculptural return piers extending inward to Z = +7.6 (hollowDepth >= 5.4m)
      putBox(poolWood, side * 3.55, 2.45, 9.9, 0.42, 4.9, 5.0, colParota);
      // Vertical bronze pilasters inside entry foyer
      for (const rz of [11.6, 9.8, 8.0]) {
        putBox(poolBronze, side * 3.30, 2.40, rz, 0.12, 4.8, 0.18, colBasalt);
      }
      // Flanking low plaza bollards strictly outside central walkway
      poolBronze.get(96).addCylinder(side * 4.2, 0.16, 15.65, 0.11, 0.10, 0.88, 16, colBasalt);
      poolBrass.get(64).addCylinder(side * 4.2, 1.00, 15.65, 0.108, 0.108, 0.06, 16, colBrass);
    }

    // Sweeping cantilevered entrance marquee canopy (Y = 4.90..5.52, projecting out to Z = +16.1)
    putBox(poolBronze, 0, 5.21, 14.55, 10.6, 0.62, 3.15, colBasalt);
    putBox(poolBrass, 0, 5.54, 14.58, 10.75, 0.06, 3.25, colBrass);
    // Warm parota acoustic timber soffit slats underneath marquee
    for (let sx = -4.8; sx <= 4.8; sx += 0.32) {
      putBox(poolWood, sx, 4.88, 14.55, 0.14, 0.06, 2.95, colParotaHi);
    }
    // Recessed warm amber marquee downlights
    for (let lx = -3.8; lx <= 3.8; lx += 1.52) {
      poolLight.get(48).addCylinder(lx, 4.86, 14.8, 0.14, 0.14, 0.03, 12, colAmber, { aoStrength: 0.0 });
      poolLight.get(48).addCylinder(lx, 4.86, 13.7, 0.14, 0.14, 0.03, 12, colAmber, { aoStrength: 0.0 });
    }
    // Iconic horizontal illuminated warm-orange architectural sign band on marquee fascia
    putBox(poolLight, 0, 5.22, 16.14, 7.6, 0.18, 0.05, colOrange, { aoStrength: 0.0 });
    putBox(poolBrass, 0, 5.38, 16.13, 8.2, 0.05, 0.06, colBrass);
    putBox(poolBrass, 0, 5.06, 16.13, 8.2, 0.05, 0.06, colBrass);

    // Interior hollow vestibule acoustic wood baffle ceiling (Y = 4.86..5.25, Z = +7.4..+12.4)
    for (let vz = 7.6; vz <= 12.2; vz += 0.38) {
      putBox(poolWood, 0, 5.02, vz, 6.8, 0.28, 0.12, shadeColor(colParota, 1.04));
    }
    // Bronze threshold floor inlay strip at Z = +13.0 (flush at Y = 0.044)
    putBox(poolBrass, 0, 0.043, 13.0, 6.4, 0.008, 0.22, colBrass);

    // Two sculpted side portal canopies at X = ±11.5 (compact, framing flanking doors)
    for (const side of [-1, 1]) {
      putBox(poolBronze, side * 11.5, 4.12, 13.75, 4.4, 0.34, 1.6, colBasalt);
      putBox(poolWood, side * 11.5, 3.93, 13.72, 4.0, 0.05, 1.35, colParotaHi);
      putBox(poolLight, side * 11.5, 3.90, 13.9, 2.8, 0.03, 0.10, colAmber, { aoStrength: 0.0 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolIvory = createPrimPool(grp, matTravertine, "cols_travertine");
    const poolStone = createPrimPool(grp, matLimestone, "cols_limestone");
    const poolBronze = createPrimPool(grp, matBronzeDark, "cols_bronze");
    const poolBrass = createPrimPool(grp, matBrassAccent, "cols_brass");

    // Inner grand nave colonnade at X = ±6.8 (13.6m clear span across central lobby!)
    // Outer aisle colonnade at X = ±13.6
    const colZs = [8.2, 2.2, -3.8, -9.8];

    const addMonumentalColumn = (cx, cz, h, rBase, rTop, flutes = 16) => {
      // Stepped basalt & brass plinth resting cleanly at Y = 0.04
      putBox(poolBronze, cx, 0.22, cz, rBase * 2.55, 0.36, rBase * 2.55, colBasalt);
      putBox(poolBrass, cx, 0.43, cz, rBase * 2.30, 0.06, rBase * 2.30, colBrass);
      poolStone.get(96).addCylinder(cx, 0.46, cz, rBase * 1.12, rBase * 1.0, 0.26, 20, colCantera);
      // Fluted entasis column shaft
      poolIvory.get(512).addCylinder(cx, 0.72, cz, rBase, rTop, h - 1.44, 24, colIvory, {
        flutes,
        fluteDepth: 0.065,
        entasis: 0.032,
        rings: 4,
      });
      // Brass decorative collar ring near capital
      poolBrass.get(96).addRing(cx, h - 0.80, cz, rTop * 0.96, rTop * 1.16, 0.14, 24, colBrass);
      // Flared capital echinus + abacus
      poolStone.get(128).addCylinder(cx, h - 0.66, cz, rTop * 1.04, rTop * 1.38, 0.42, 20, colCantera);
      putBox(poolIvory, cx, h - 0.12, cz, rTop * 2.9, 0.24, rTop * 2.9, colIvory);
    };

    for (const cz of colZs) {
      for (const side of [-1, 1]) {
        // Grand nave columns (full height to ceiling ribs at Y = 11.4m)
        addMonumentalColumn(side * 6.8, cz, 11.4, 0.46, 0.38, 16);
        // Side aisle columns (supporting mezzanine & outer bays)
        addMonumentalColumn(side * 13.6, cz, 11.4, 0.38, 0.32, 12);
      }
    }

    // Soaring transverse arches spanning central atrium along X at each column axis
    for (const cz of colZs) {
      poolIvory.get(512).addArch(0, 7.6, cz, 13.6, 3.8, 0.56, 0.52, 24, shadeColor(colIvory, 0.98), {
        spandrel: false,
        keystone: true,
      });
      // Subtle brass arch soffit accent rib
      poolBrass.get(384).addArch(0, 7.56, cz, 12.6, 3.3, 0.16, 0.10, 20, colBrass, {
        spandrel: false,
        keystone: false,
      });
    }

    // Longitudinal arcade rows connecting columns along Z (X = ±6.8 and ±13.6)
    for (const side of [-1, 1]) {
      poolStone.get(1600).addArcadeRow(side * 6.8, 5.4, -0.8, 3, 6.0, 5.8, 0.50, 0.56, colCantera, {
        yaw: Math.PI * 0.5,
        segs: 14,
        plinth: false,
        cornice: true,
        corniceHeight: 0.48,
        keystone: true,
      });
      // Transverse tie beams linking inner and outer colonnade
      for (const cz of colZs) {
        putBox(poolBronze, side * 10.2, 5.0, cz, 6.4, 0.36, 0.42, colBasalt);
        putBox(poolIvory, side * 10.2, 11.15, cz, 6.8, 0.50, 0.56, colIvory);
      }
    }

    // Side exterior colonnade pilasters framing the +Z entrance portico
    for (const px of [-8.8, -14.8, 8.8, 14.8]) {
      poolIvory.get(256).addCylinder(px, 0.16, 13.35, 0.34, 0.30, 11.2, 16, colIvory, { flutes: 12, fluteDepth: 0.05 });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolIvory = createPrimPool(grp, matTravertine, "mezz_travertine");
    const poolWood = createPrimPool(grp, matParotaWood, "mezz_parota");
    const poolBronze = createPrimPool(grp, matBronzeDark, "mezz_bronze");
    const poolBrass = createPrimPool(grp, matBrassAccent, "mezz_brass");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mezz_glass");
    const poolLight = createPrimPool(grp, matWarmOled, "mezz_lights");

    const mezzY = 5.2;
    const slabH = 0.42;

    // U-shaped mezzanine deck: rear gallery (Z: -14.9..-9.4) + East & West wings (X: ±13.6..±18.9)
    putBox(poolIvory, 0, mezzY - slabH * 0.5, -12.15, 37.8, slabH, 5.5, colIvory);
    putBox(poolWood, 0, mezzY - slabH - 0.04, -12.15, 37.6, 0.08, 5.3, colParota);
    for (const side of [-1, 1]) {
      putBox(poolIvory, side * 16.25, mezzY - slabH * 0.5, 0.5, 5.3, slabH, 19.8, colIvory);
      putBox(poolWood, side * 16.25, mezzY - slabH - 0.04, 0.5, 5.1, 0.08, 19.6, colParota);
      // Mezzanine fascia trim facing atrium
      putBox(poolBronze, side * 13.56, mezzY - slabH * 0.5, 0.5, 0.14, slabH + 0.08, 19.9, colBasalt);
      putBox(poolBrass, side * 13.54, mezzY + 0.04, 0.5, 0.10, 0.06, 19.9, colBrass);
      // Curved overlook balcony lobe projecting gracefully near Z = -9.4
      addArcSlab(poolIvory, side * 10.6, -9.4, 1.2, 3.0, mezzY - slabH, mezzY, side === 1 ? Math.PI * 0.5 : 0, side === 1 ? Math.PI : Math.PI * 0.5, 16, colIvory);
    }
    putBox(poolBronze, 0, mezzY - slabH * 0.5, -9.38, 27.2, slabH + 0.08, 0.14, colBasalt);
    putBox(poolBrass, 0, mezzY + 0.04, -9.36, 27.2, 0.06, 0.10, colBrass);

    // Central curved grand overlook apron protruding softly at (0, -9.4)
    addArcSlab(poolIvory, 0, -9.4, 0.2, 2.2, mezzY - slabH, mezzY, 0, Math.PI, 24, colIvory);
    addArcSlab(poolBrass, 0, -9.4, 2.15, 2.28, mezzY - 0.06, mezzY + 0.06, 0, Math.PI, 24, colBrass);

    // Glass & bronze mezzanine balustrades along rear edge (split cleanly for stair landings)
    const addRailSegment = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.2) return;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const yaw = -Math.atan2(z1 - z0, x1 - x0);
      putBox(poolGlass, cx, mezzY + 0.52, cz, len, 0.94, 0.04, [0.46, 0.37, 0.27, 0.65], { yaw, aoStrength: 0.12 });
      putBox(poolBrass, cx, mezzY + 1.04, cz, len + 0.06, 0.055, 0.08, colBrass, { yaw });
      putBox(poolBronze, cx, mezzY + 0.06, cz, len, 0.08, 0.09, colBasalt, { yaw });
      const posts = Math.max(2, Math.round(len / 1.8) + 1);
      for (let i = 0; i < posts; i++) {
        const t = i / (posts - 1);
        putBox(poolBronze, x0 + (x1 - x0) * t, mezzY + 0.52, z0 + (z1 - z0) * t, 0.055, 1.04, 0.055, colBasalt, { yaw });
      }
    };

    // Rear balcony rails
    addRailSegment(-13.5, -9.38, -2.2, -9.38);
    addRailSegment(2.2, -9.38, 13.5, -9.38);
    // Curved center overlook rail
    const cSegs = 16;
    for (let i = 0; i < cSegs; i++) {
      const a0 = (Math.PI * i) / cSegs;
      const a1 = (Math.PI * (i + 1)) / cSegs;
      addRailSegment(Math.cos(a0) * 2.15, -9.4 + Math.sin(a0) * 2.15, Math.cos(a1) * 2.15, -9.4 + Math.sin(a1) * 2.15);
    }
    // East & West wing balcony rails (leaving open landing gap for stairs at Z: -4.8..-7.0)
    for (const side of [-1, 1]) {
      const rx = side * 13.62;
      addRailSegment(rx, -9.38, rx, -7.2);
      addRailSegment(rx, -4.6, rx, 10.4);
      addRailSegment(rx, 10.4, side * 18.8, 10.4);
    }

    // Twin monumental open acoustic staircases flanking the central nave (X = ±10.6)
    // Lower flight: Z = +4.2 -> -0.6 (Y: 0.04 -> 2.60)
    // Intermediate cantilevered landing: Z = -0.6..-2.6 (Y: 2.60)
    // Upper flight: Z = -2.6 -> -9.4 (Y: 2.60 -> 5.20)
    for (const side of [-1, 1]) {
      const sx = side * 10.6;
      addMonumentalStair(poolWood, poolBronze, poolLight, sx, 4.2, -0.6, 2.35, 0.04, 2.60, 14);
      // Intermediate landing slab supported by sculpted fluted bronze drum column
      putBox(poolIvory, sx, 2.48, -1.6, 2.75, 0.24, 2.1, colIvory);
      putBox(poolWood, sx, 2.34, -1.6, 2.65, 0.06, 2.0, colParota);
      poolBronze.get(96).addCylinder(sx, 0.04, -1.6, 0.26, 0.20, 2.30, 18, colBasalt);
      poolBrass.get(64).addRing(sx, 0.04, -1.6, 0.24, 0.36, 0.10, 18, colBrass);
      // Upper flight up to rear mezzanine
      addMonumentalStair(poolWood, poolBronze, poolLight, sx, -2.6, -9.4, 2.35, 2.60, 5.20, 16);
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (exact maxY = 14.000m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolWood = createPrimPool(grp, matParotaWood, "ceil_acoustic_ribs");
    const poolIvory = createPrimPool(grp, matTravertine, "ceil_deck");
    const poolBronze = createPrimPool(grp, matBronzeDark, "ceil_trusses");
    const poolBrass = createPrimPool(grp, matBrassAccent, "ceil_skylight_trim");
    const poolGlass = createPrimPool(grp, matWarmGlass, "ceil_skylight_glass");

    // Solid outer perimeter roof deck slabs leaving a grand central skylight opening (X: -8.0..+8.0, Z: -7.6..+5.6)
    putBox(poolIvory, -13.75, 12.62, -1.25, 11.5, 0.36, 28.5, shadeColor(colIvory, 0.88));
    putBox(poolIvory, 13.75, 12.62, -1.25, 11.5, 0.36, 28.5, shadeColor(colIvory, 0.88));
    putBox(poolIvory, 0, 12.62, 9.3, 16.0, 0.36, 7.4, shadeColor(colIvory, 0.88));
    putBox(poolIvory, 0, 12.62, -11.55, 16.0, 0.36, 7.9, shadeColor(colIvory, 0.88));

    // Iconic undulating parametric acoustic parota wood ceiling wave ribs running along X
    const ribCount = 26;
    const ribSpanZ0 = -14.4;
    const ribSpanZ1 = 12.0;
    for (let i = 0; i < ribCount; i++) {
      const rz = ribSpanZ0 + ((ribSpanZ1 - ribSpanZ0) * i) / (ribCount - 1);
      const inSkylight = rz > -7.2 && rz < 5.2;
      const segs = 28;
      // Sculpted sinusoidal soffit profile evoking a symphony hall acoustic cloud
      const evalBottomY = (u) => {
        const x = -18.8 + u * 37.6;
        const archLift = 0.72 * Math.cos((x / 18.8) * Math.PI * 0.5);
        const ripple = 0.24 * Math.sin(u * Math.PI * 3.0 + i * 0.35);
        return 11.25 + archLift + ripple;
      };

      const addRibBand = (x0, x1) => {
        const n = Math.max(6, Math.round(((x1 - x0) / 37.6) * segs));
        addParametricPatch(
          poolWood,
          n,
          1,
          (u, v) => {
            const x = x0 + u * (x1 - x0);
            const uFull = (x + 18.8) / 37.6;
            const yBot = evalBottomY(uFull);
            return [x, v === 0 ? yBot : 12.46, rz + 0.09];
          },
          () => (i % 2 === 0 ? colParota : colParotaHi),
          { uvScaleU: 8, uvScaleV: 1 }
        );
        addParametricPatch(
          poolWood,
          n,
          1,
          (u, v) => {
            const x = x0 + u * (x1 - x0);
            const uFull = (x + 18.8) / 37.6;
            const yBot = evalBottomY(uFull);
            return [x, v === 0 ? yBot : 12.46, rz - 0.09];
          },
          () => (i % 2 === 0 ? shadeColor(colParota, 0.94) : shadeColor(colParotaHi, 0.94)),
          { flip: true, uvScaleU: 8, uvScaleV: 1 }
        );
        // Bottom curved soffit cap
        addParametricPatch(
          poolWood,
          n,
          1,
          (u, v) => {
            const x = x0 + u * (x1 - x0);
            const uFull = (x + 18.8) / 37.6;
            const yBot = evalBottomY(uFull);
            return [x, yBot, rz + (v === 0 ? -0.09 : 0.09)];
          },
          () => shadeColor(colParotaHi, 0.92),
          { flip: true, uvScaleU: 8, uvScaleV: 1 }
        );
      };

      if (inSkylight) {
        addRibBand(-18.8, -8.1);
        addRibBand(8.1, 18.8);
      } else {
        addRibBand(-18.8, 18.8);
      }
    }

    // Heavy longitudinal bronze steel skylight trusses running along Z
    for (const tx of [-8.0, -4.0, 0.0, 4.0, 8.0]) {
      putBox(poolBronze, tx, 12.42, -1.0, 0.28, 0.42, 13.4, colBasalt);
    }

    // Grand central stepped skylight clerestory monitor rising strictly to maxY = 14.000m
    // Vertical curb frame (Y: 12.60..13.55)
    for (const s of [-1, 1]) {
      putBox(poolIvory, s * 8.15, 13.08, -1.0, 0.36, 0.96, 13.5, colIvory);
      putBox(poolIvory, 0, 13.08, -1.0 + s * 6.75, 16.6, 0.96, 0.36, colIvory);
    }
    // Pitched warm-tinted skylight glass panels rising from Y = 13.55 to ridge at Y = 13.94
    const addSkylightSlope = (xLow, xHigh, z0, z1, yLow, yHigh, flip) => {
      const mb = poolGlass.get(16);
      const p0 = [xLow, yLow, z0];
      const p1 = [xHigh, yHigh, z0];
      const p2 = [xHigh, yHigh, z1];
      const p3 = [xLow, yLow, z1];
      if (!flip) {
        mb.addFlatQuad(p0, p1, p2, p3, [0.55, 0.44, 0.30, 0.58], { aoStrength: 0.05 });
      } else {
        mb.addFlatQuad(p3, p2, p1, p0, [0.55, 0.44, 0.30, 0.58], { aoStrength: 0.05 });
      }
    };
    addSkylightSlope(-8.0, 0.0, -7.6, 5.6, 13.54, 13.92, false);
    addSkylightSlope(8.0, 0.0, -7.6, 5.6, 13.54, 13.92, true);

    // Ridge beam capped cleanly at Y = 14.000m EXACT
    putBox(poolBrass, 0, 13.94, -1.0, 0.38, 0.12, 13.6, colBrass);
    // Skylight bronze rafters every 2.2m along Z
    for (let gz = -7.6; gz <= 5.6; gz += 2.2) {
      putBox(poolBronze, -4.0, 13.73, gz, 8.2, 0.14, 0.16, colBasalt, { yaw: 0 });
      putBox(poolBronze, 4.0, 13.73, gz, 8.2, 0.14, 0.16, colBasalt, { yaw: 0 });
      putBox(poolBrass, 0, 13.86, gz, 0.24, 0.24, 0.24, colBrass);
    }

    // Exterior azotea screened HVAC units tucked cleanly behind parapet
    for (const side of [-1, 1]) {
      putBox(poolBronze, side * 14.5, 13.20, -10.5, 4.2, 0.78, 3.0, colBasalt);
      // Louver slats on HVAC screen
      for (let ly = 12.92; ly <= 13.48; ly += 0.14) {
        putBox(poolBrass, side * 14.5, ly, -8.98, 4.1, 0.04, 0.08, colCantera);
      }
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolWood = createPrimPool(grp, matParotaWood, "fix_parota");
    const poolIvory = createPrimPool(grp, matTravertine, "fix_travertine");
    const poolBronze = createPrimPool(grp, matBronzeDark, "fix_bronze");
    const poolBrass = createPrimPool(grp, matBrassAccent, "fix_brass");
    const poolBot = createPrimPool(grp, matBotanical, "fix_botanical");
    const poolLight = createPrimPool(grp, matWarmOled, "fix_lights");

    // Sculpted Box-Office / Concierge Desk (West wing, X = -10.2, Z = +7.8)
    addArcSlab(poolWood, -10.2, 7.8, 1.3, 2.25, 0.04, 1.02, -Math.PI * 0.6, Math.PI * 0.35, 18, colParota);
    addArcSlab(poolIvory, -10.2, 7.8, 1.24, 2.34, 1.02, 1.12, -Math.PI * 0.62, Math.PI * 0.37, 18, colIvory);
    addArcSlab(poolLight, -10.2, 7.8, 2.20, 2.28, 0.06, 0.12, -Math.PI * 0.58, Math.PI * 0.33, 16, colAmber, { aoStrength: 0.0 });

    // Espresso / Program Kiosk Counter (East wing, X = +10.2, Z = +7.8)
    addArcSlab(poolWood, 10.2, 7.8, 1.3, 2.25, 0.04, 1.02, Math.PI * 0.65, Math.PI * 1.6, 18, colParotaHi);
    addArcSlab(poolIvory, 10.2, 7.8, 1.24, 2.34, 1.02, 1.12, Math.PI * 0.63, Math.PI * 1.62, 18, colIvory);
    addArcSlab(poolLight, 10.2, 7.8, 2.20, 2.28, 0.06, 0.12, Math.PI * 0.67, Math.PI * 1.58, 16, colAmber, { aoStrength: 0.0 });

    // 8 sculptural parota-and-bronze acoustic benches flanking the colonnade (center stays wide open!)
    const benchCoords = [
      [-5.2, 5.2, Math.PI * 0.5],
      [5.2, 5.2, Math.PI * 0.5],
      [-5.2, -0.8, Math.PI * 0.5],
      [5.2, -0.8, Math.PI * 0.5],
      [-5.2, -6.8, Math.PI * 0.5],
      [5.2, -6.8, Math.PI * 0.5],
      [-15.8, 2.2, Math.PI * 0.5],
      [15.8, 2.2, Math.PI * 0.5],
    ];
    for (const [bx, bz, yaw] of benchCoords) {
      addAcousticBench(poolWood, poolBronze, bx, bz, yaw, 3.0, colParota, colParotaHi, colBasalt);
    }

    // 6 freestanding vertical concert-season display totems with warm amber OLED edge strips
    const totemCoords = [
      [-6.8, 10.4, 0],
      [6.8, 10.4, 0],
      [-15.8, 8.2, Math.PI * 0.5],
      [15.8, 8.2, Math.PI * 0.5],
      [-15.8, -5.8, Math.PI * 0.5],
      [15.8, -5.8, Math.PI * 0.5],
    ];
    for (const [tx, tz, yaw] of totemCoords) {
      putBox(poolBronze, tx, 0.12, tz, 1.15, 0.16, 0.44, colBasalt, { yaw });
      putBox(poolBronze, tx, 1.38, tz, 0.96, 2.38, 0.16, colBasalt, { yaw });
      putBox(poolIvory, tx, 1.46, tz, 0.80, 1.98, 0.19, shadeColor(colIvory, 0.95), { yaw });
      putBox(poolLight, tx, 2.30, tz, 0.82, 0.08, 0.21, colOrange, { yaw, aoStrength: 0.0 });
      putBox(poolBrass, tx, 0.56, tz, 0.84, 0.06, 0.21, colBrass, { yaw });
    }

    // Suspended sculptural bronze & warm-amber acoustic chandelier halo rings in central atrium
    const rings = [
      { y: 9.2, rIn: 2.35, rOut: 2.55, h: 0.22 },
      { y: 8.4, rIn: 1.55, rOut: 1.72, h: 0.18 },
      { y: 7.7, rIn: 0.85, rOut: 0.99, h: 0.16 },
    ];
    for (const rg of rings) {
      poolBrass.get(256).addRing(0, rg.y, -1.0, rg.rIn, rg.rOut, rg.h, 48, colBrass);
      poolLight.get(192).addRing(0, rg.y - 0.03, -1.0, rg.rIn + 0.03, rg.rOut - 0.03, 0.05, 48, colAmber, { aoStrength: 0.0 });
      // Suspension cables up to skylight trusses
      for (let k = 0; k < 4; k++) {
        const a = (TAU * k) / 4 + 0.4;
        const rx = Math.cos(a) * ((rg.rIn + rg.rOut) * 0.5);
        const rz = -1.0 + Math.sin(a) * ((rg.rIn + rg.rOut) * 0.5);
        const cLen = 12.6 - (rg.y + rg.h);
        poolBronze.get(32).addCylinder(rx, rg.y + rg.h, rz, 0.014, 0.014, cLen, 6, colBasalt);
      }
    }

    // Exterior raised concrete planter beds with multi-lobe trees strictly inside sidewalk corners
    const treeBeds = [
      [-18.8, 14.3, 101],
      [18.8, 14.3, 202],
      [-20.6, 4.5, 303],
      [20.6, 4.5, 404],
    ];
    for (const [tx, tz, seed] of treeBeds) {
      putBox(poolIvory, tx, 0.34, tz, 1.8, 0.36, 1.8, colCantera);
      putBox(poolBot, tx, 0.50, tz, 1.48, 0.08, 1.48, colJade);
      poolBot.get(2400).addTreeCluster(tx, 0.50, tz, 1, 0.2, 4.6, colParotaDark, colFoliage, {
        seed,
        planter: false,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
      });
    }

    // 4 exterior Belenes plaza streetlamps flanking the walkway (never on asphalt)
    for (const lx of [-15.2, -7.8, 7.8, 15.2]) {
      addPlazaStreetlamp(poolBronze, poolLight, lx, 15.5, 5.4, colBasalt, colAmber);
    }

    // 2 sculpted interior jade planters flanking the deep rear corners
    for (const side of [-1, 1]) {
      poolIvory.get(96).addCylinder(side * 16.5, 0.04, -12.8, 0.72, 0.80, 0.65, 16, colCantera);
      poolBot.get(64).addCylinder(side * 16.5, 0.66, -12.8, 0.64, 0.64, 0.06, 14, colJade);
      poolBot.get(1800).addTreeCluster(side * 16.5, 0.68, -12.8, 1, 0.1, 3.2, colParotaDark, colJade, {
        seed: side > 0 ? 505 : 606,
        planter: false,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 8,
      });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Zero-Blue OLED indirect glow channels)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolLight = createPrimPool(grp, matWarmOled, "coves_oled");
    const poolBrass = createPrimPool(grp, matBrassAccent, "coves_reflectors");

    // Continuous linear warm amber ceiling coves running along the skylight perimeter
    for (const side of [-1, 1]) {
      putBox(poolLight, side * 8.15, 12.50, -1.0, 0.16, 0.08, 13.4, colAmber, { aoStrength: 0.0 });
      putBox(poolLight, 0, 12.50, -1.0 + side * 6.75, 16.2, 0.08, 0.16, colAmber, { aoStrength: 0.0 });
      // Mezzanine underside indirect warm amber reveal strips
      putBox(poolLight, side * 13.72, 4.74, 0.5, 0.12, 0.06, 19.6, colAmber, { aoStrength: 0.0 });
      // Wall grazing amber coves above East/West acoustic baffles
      putBox(poolLight, side * 18.80, 9.28, -1.25, 0.10, 0.08, 26.8, colOrange, { aoStrength: 0.0 });
      putBox(poolBrass, side * 18.86, 9.24, -1.25, 0.16, 0.04, 27.0, colBrass);
    }
    // Rear mezzanine fascia cove strip
    putBox(poolLight, 0, 4.74, -9.52, 27.0, 0.06, 0.12, colAmber, { aoStrength: 0.0 });
    // Rear wall acoustic louver uplight cove
    putBox(poolLight, 0, 5.42, -14.80, 35.8, 0.08, 0.14, colOrange, { aoStrength: 0.0 });

    // Uplight warm amber collar rings on every grand nave column capital
    const colZs = [8.2, 2.2, -3.8, -9.8];
    for (const cz of colZs) {
      for (const side of [-1, 1]) {
        poolLight.get(96).addRing(side * 6.8, 10.68, cz, 0.40, 0.48, 0.08, 20, colAmber, { aoStrength: 0.0 });
        poolLight.get(96).addRing(side * 13.6, 10.68, cz, 0.34, 0.41, 0.08, 16, colAmber, { aoStrength: 0.0 });
      }
    }

    // Exterior warm amber architectural facade glow bars flanking the upper curtain wall
    for (let bx = -13.6; bx <= 13.6; bx += 5.44) {
      putBox(poolLight, bx, 11.42, 13.10, 2.6, 0.08, 0.10, colAmber, { aoStrength: 0.0 });
    }
    putBox(poolLight, 0, 5.66, 13.16, 38.4, 0.06, 0.08, colOrange, { aoStrength: 0.0 });

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // =========================================================================
  // Root node binding (EXACT requiredParts + entrance_main, NO mesh on root)
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const requiredNonRoot = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...requiredNonRoot];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childNodeIndices = childNames.map((n) => {
    const idx = nodeMap.get(n);
    if (idx === undefined) throw new Error(`Missing required child node: ${n}`);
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 13.0,
        widthM: 6.4,
        heightM: 4.8,
        hollowDepthM: 10.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]})`);
}

buildI43();
