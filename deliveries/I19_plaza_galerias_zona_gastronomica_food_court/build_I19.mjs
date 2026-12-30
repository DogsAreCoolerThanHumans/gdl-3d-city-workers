#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I19
 * Plaza Galerias Zona Gastronomica Food Court (Zapopan, Jalisco)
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
const SHARD_ID = "I19";
const BUILDER_NAME = "build_I19.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Rafael Sanzio";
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

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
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
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.05));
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

function addDiningSet(pools, cx, yBase, cz, yaw, colWood, colBronze, colUpholstery, colCream) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Pedestal dining table (round sculpted parota top + flared bronze base)
  const pWood = pools.wood.get(320);
  const pMetal = pools.metal.get(400);
  pMetal.addCylinder(cx, yBase, cz, 0.34, 0.28, 0.04, 12, colBronze, { groundY: yBase });
  pMetal.addCylinder(cx, yBase + 0.04, cz, 0.065, 0.055, 0.68, 10, shadeColor(colBronze, 0.9), { groundY: yBase });
  pMetal.addCylinder(cx, yBase + 0.70, cz, 0.24, 0.28, 0.03, 10, colBronze, { groundY: yBase });
  pWood.addCylinder(cx, yBase + 0.725, cz, 0.62, 0.64, 0.045, 16, colWood, { groundY: yBase });
  // Subtle centerpiece tray
  pMetal.addCylinder(cx, yBase + 0.77, cz, 0.09, 0.11, 0.025, 10, shadeColor(colCream, 0.95), { groundY: yBase });

  // Four molded dining chairs around the table
  for (let i = 0; i < 4; i++) {
    const a = yaw + (i * Math.PI) / 2 + Math.PI / 4;
    const chX = cx + Math.cos(a) * 0.92;
    const chZ = cz + Math.sin(a) * 0.92;
    const chYaw = Math.atan2(-(cx - chX), -(cz - chZ));
    const cc = Math.cos(chYaw);
    const ss = Math.sin(chYaw);
    const cxf = (lx, lz) => [chX + lx * cc + lz * ss, chZ - lx * ss + lz * cc];

    const pm = pools.metal.get(160);
    const pw = pools.wood.get(160);
    // 4 tapered legs
    for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) {
      const [wx, wz] = cxf(lx, lz);
      pm.addCylinder(wx, yBase, wz, 0.018, 0.022, 0.44, 6, colBronze, { groundY: yBase });
    }
    // Seat cushion
    pw.addBox(chX, yBase + 0.455, chZ, 0.44, 0.055, 0.42, colUpholstery, { yaw: chYaw, groundY: yBase });
    // Backrest posts & curved upper rail
    const [blx, blz] = cxf(-0.18, 0.19);
    const [brx, brz] = cxf(0.18, 0.19);
    pm.addCylinder(blx, yBase + 0.44, blz, 0.017, 0.015, 0.38, 6, colBronze, { groundY: yBase });
    pm.addCylinder(brx, yBase + 0.44, brz, 0.017, 0.015, 0.38, 6, colBronze, { groundY: yBase });
    const [bmx, bmz] = cxf(0, 0.20);
    pw.addBox(bmx, yBase + 0.78, bmz, 0.44, 0.14, 0.045, colUpholstery, { yaw: chYaw, groundY: yBase });
  }
  void xf;
}

function addLongBoothSet(pools, cx, yBase, cz, lengthX, colStone, colWood, colGreen, colAmber, colBronze) {
  const pm = pools.metal.get(400);
  const pw = pools.wood.get(400);
  const ps = pools.stone.get(300);

  // Central planter spine + double-sided upholstered banquette benches
  ps.addBox(cx, yBase + 0.48, cz, lengthX, 0.96, 0.90, colStone, { groundY: yBase });
  ps.addBox(cx, yBase + 0.98, cz, lengthX + 0.12, 0.08, 1.02, shadeColor(colWood, 0.95), { groundY: yBase });
  // Soil bed inside planter
  pw.addBox(cx, yBase + 0.96, cz, lengthX - 0.18, 0.06, 0.72, shadeColor(colWood, 0.45), { groundY: yBase });

  for (const side of [-1, 1]) {
    const bz = cz + side * 0.78;
    // Plinth & seat base
    pm.addBox(cx, yBase + 0.14, bz, lengthX - 0.12, 0.28, 0.56, shadeColor(colBronze, 0.75), { groundY: yBase });
    pw.addBox(cx, yBase + 0.38, bz, lengthX - 0.04, 0.20, 0.62, side > 0 ? colGreen : shadeColor(colAmber, 0.85), { groundY: yBase });
    // Segmented back cushions
    const segs = 4;
    const sw = (lengthX - 0.24) / segs;
    for (let i = 0; i < segs; i++) {
      const sx = cx - (lengthX - 0.24) * 0.5 + (i + 0.5) * sw;
      pw.addBox(sx, yBase + 0.66, cz + side * 0.52, sw - 0.08, 0.40, 0.12, side > 0 ? shadeColor(colGreen, 1.06) : colAmber, { groundY: yBase });
    }
    // Flanking rectangular cafe tables
    for (const txOff of [-lengthX * 0.28, lengthX * 0.28]) {
      const tx = cx + txOff;
      const tz = cz + side * 1.62;
      pm.addCylinder(tx, yBase, tz, 0.26, 0.20, 0.04, 10, colBronze, { groundY: yBase });
      pm.addCylinder(tx, yBase + 0.04, tz, 0.055, 0.05, 0.68, 8, shadeColor(colBronze, 0.85), { groundY: yBase });
      pw.addBox(tx, yBase + 0.74, tz, 1.15, 0.05, 0.72, colWood, { groundY: yBase });
    }
  }
}

function addFoodStallFront(pools, cx, cz, yaw, width, colWall, colWood, colBronze, colAccent, colAmber, colCream) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  const ps = pools.stone.get(300);
  const pw = pools.wood.get(300);
  const pm = pools.metal.get(300);
  const pl = pools.light.get(160);

  // Back wall backing panel & service counter opening
  const [bwX, bwZ] = xf(0, -1.6);
  ps.addBox(bwX, 2.15, bwZ, width, 4.3, 0.28, shadeColor(colWall, 0.88), { yaw });

  // Lower sculpted service counter
  const [ctX, ctZ] = xf(0, 0.15);
  pw.addBox(ctX, 0.50, ctZ, width - 0.35, 1.00, 0.85, colWood, { yaw });
  ps.addBox(ctX, 1.03, ctZ, width - 0.25, 0.07, 0.98, colCream, { yaw });
  // Vertical wood slats on counter front
  const nSlats = Math.max(6, Math.round((width - 0.6) / 0.26));
  const sStep = (width - 0.6) / nSlats;
  for (let i = 0; i < nSlats; i++) {
    const lx = -(width - 0.6) * 0.5 + (i + 0.5) * sStep;
    const [slX, slZ] = xf(lx, 0.59);
    pw.addBox(slX, 0.48, slZ, 0.09, 0.86, 0.05, i % 2 === 0 ? shadeColor(colWood, 0.78) : colWood, { yaw });
  }

  // Side partition pilasters
  for (const side of [-1, 1]) {
    const [pX, pZ] = xf(side * (width * 0.5 - 0.18), -0.6);
    ps.addBox(pX, 2.2, pZ, 0.36, 4.4, 2.1, shadeColor(colWall, 0.94), { yaw });
    const [trX, trZ] = xf(side * (width * 0.5 - 0.18), 0.48);
    pm.addBox(trX, 2.2, trZ, 0.12, 4.4, 0.08, colBronze, { yaw });
  }

  // Upper fascia signage band with warm-amber backlit menu boards
  const [faX, faZ] = xf(0, 0.25);
  pm.addBox(faX, 3.65, faZ, width - 0.1, 1.05, 0.55, colAccent, { yaw });
  pm.addBox(faX, 3.10, faZ + (s * 0.0), width + 0.08, 0.09, 0.68, colBronze, { yaw });
  pm.addBox(faX, 4.20, faZ, width + 0.08, 0.10, 0.70, colBronze, { yaw });

  // Warm amber menu board strips inside fascia
  for (const mOff of [-width * 0.26, 0, width * 0.26]) {
    const [mX, mZ] = xf(mOff, 0.54);
    pl.addBox(mX, 3.65, mZ, width * 0.22, 0.52, 0.04, colAmber, { yaw });
  }
  // Underside warm light strip over counter
  const [ltX, ltZ] = xf(0, 0.32);
  pl.addBox(ltX, 3.03, ltZ, width - 0.6, 0.05, 0.14, colAmber, { yaw });

  // Stainless/bronze exhaust hood behind counter
  const [hdX, hdZ] = xf(0, -0.95);
  pm.addBox(hdX, 2.55, hdZ, width - 1.0, 0.42, 0.95, shadeColor(colBronze, 0.72), { yaw });
}

function addFloorLampOrBollard(pools, x, y0, z, height, colMetal, colLight, isTall = false) {
  const pm = pools.metal.get(180);
  const pl = pools.light.get(120);
  if (isTall) {
    pm.addCylinder(x, y0, z, 0.20, 0.14, 0.35, 10, colMetal, { groundY: y0 });
    pm.addCylinder(x, y0 + 0.35, z, 0.085, 0.055, height - 0.75, 10, colMetal, { groundY: y0 });
    pm.addCylinder(x, y0 + height - 0.40, z, 0.12, 0.16, 0.12, 10, colMetal, { groundY: y0 });
    pl.addSphere(x, y0 + height - 0.14, z, 0.19, 0.22, 0.19, 8, 12, colLight, { groundY: y0 });
    pm.addCylinder(x, y0 + height + 0.06, z, 0.26, 0.06, 0.10, 12, colMetal, { groundY: y0 });
  } else {
    pm.addCylinder(x, y0, z, 0.11, 0.095, height - 0.18, 10, colMetal, { groundY: y0 });
    pl.addCylinder(x, y0 + height - 0.18, z, 0.088, 0.088, 0.11, 10, colLight, { groundY: y0 });
    pm.addCylinder(x, y0 + height - 0.07, z, 0.115, 0.09, 0.07, 10, colMetal, { groundY: y0 });
  }
}

function buildI19() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I19_Plaza_Galerias_Zona_Gastronomica_Food_Court");

  // Strictly Zero-Blue OLED Guadalajara PBR Materials
  const matLimestone = scene.addMaterial("Caliza_Y_Travertino_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerrazzo = scene.addMaterial("Terrazo_Y_Concreto_Piso", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matParota = scene.addMaterial("Madera_Parota_Y_Tapiz", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Acero_Oscuro_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Domo_Y_Barandales_Ambar", {
    baseColorFactor: [0.46, 0.37, 0.26, 0.45],
    metallicFactor: 0.18,
    roughnessFactor: 0.08,
    doubleSided: true,
    alphaMode: "BLEND",
  });
  const matBotanical = scene.addMaterial("Jardinera_Botanica_Interior", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Cove_OLED_Ambar_Calido", {
    baseColorFactor: [1.0, 0.84, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#EDE6DA, #C7B8A1, #8C6D4F, #383430, #D8914E, #2D6A4F)
  const colCream = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colWood = hexToLinear("#8C6D4F");
  const colWoodDark = hexToLinear("#5C432E");
  const colSteel = hexToLinear("#383430");
  const colBronze = hexToLinear("#A17243");
  const colAmber = hexToLinear("#D8914E");
  const colAmberBright = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7650");
  const colTerra = hexToLinear("#B75C38");
  const colTactile = hexToLinear("#E5A93B");
  const colCurb = hexToLinear("#B9AD9C");
  const colConcrete = hexToLinear("#7E766E");

  // Dimensions: 44m (X in [-22, +22]) x 14m (Y in [0, 14]) x 38m (Z in [-19, +19])
  // Main Hall Perimeter Walls: X in [-19.5, +19.5], Z in [-16.0, +15.0]
  // South (+Z) facade faces Av. Rafael Sanzio at Z = +15.0m.
  // entrance_main: X in [-2.8, +2.8] (5.6m wide), Y in [0.06, 4.66] (4.6m tall), hollow depth 6.0m (Z: +15.0 -> +9.0).
  const HALFX = 19.5;
  const Z_SOUTH = 15.0;
  const Z_NORTH = -16.0;
  const FLOOR_TOP = 0.06;
  const MEZZ_Y = 5.4;
  const ROOF_Y = 10.6;
  const WALL_T = 0.56;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matTerrazzo, "floor_terrazzo");
    const poolCurb = createPrimPool(grp, matLimestone, "banqueta_curbs");
    const poolTrim = createPrimPool(grp, matBronze, "floor_brass_inlays");

    // Base structural slab strictly resting at Y = 0.0000
    poolFloor.get(64).addBox(0, 0.03, 0, 44.0, 0.06, 38.0, shadeColor(colConcrete, 0.92), { groundY: 0.0 });

    // Patterned interior terrazzo floor patch (X in [-19.5, 19.5], Z in [-16.0, 15.0])
    addParametricPatch(
      poolFloor,
      78,
      62,
      (u, v) => {
        const x = -HALFX + u * (HALFX * 2);
        const z = Z_NORTH + v * (Z_SOUTH - Z_NORTH);
        return [x, FLOOR_TOP + 0.004, z];
      },
      (u, v, p) => {
        const tx = Math.floor((p[0] + 20) / 1.5);
        const tz = Math.floor((p[2] + 18) / 1.5);
        const inAisle = Math.abs(p[0]) < 2.8 || Math.abs(p[2] - 11.5) < 2.4;
        const checker = (tx + tz) % 2 === 0;
        if (inAisle) {
          return checker ? shadeColor(colCream, 0.99) : shadeColor(colSand, 1.03);
        }
        return checker ? shadeColor(colCream, 0.92) : shadeColor(colSand, 0.92);
      },
      { groundY: 0.0, aoStrength: 0.16, uvScaleU: 16, uvScaleV: 12 }
    );

    // Subtle brass floor divider strips along main walkable corridor
    for (const bx of [-2.85, 2.85]) {
      poolTrim.get(32).addBox(bx, FLOOR_TOP + 0.006, 0.0, 0.08, 0.012, 30.8, colBronze, { groundY: 0.0 });
    }
    for (const bz of [-8.0, 0.0, 8.8, 14.9]) {
      poolTrim.get(32).addBox(0, FLOOR_TOP + 0.006, bz, 38.8, 0.012, 0.08, colBronze, { groundY: 0.0 });
    }

    // Continuous 0.16m raised exterior banquetas / plaza apron along +Z (Av. Rafael Sanzio), -Z, +X, -X
    // Split +Z banqueta carefully around the flush entrance ramp so Y=0.06 walks smoothly into entrance_main!
    const curbH = 0.16;
    // +Z outer sidewalk left & right wings (flanking flush entry plaza X in [-4.0, +4.0])
    poolCurb.get(64).addBox(-13.0, curbH * 0.5, 17.0, 18.0, curbH, 4.0, colCurb, { groundY: 0.0 });
    poolCurb.get(64).addBox(13.0, curbH * 0.5, 17.0, 18.0, curbH, 4.0, colCurb, { groundY: 0.0 });
    // Flush central entry apron (gentle ramp from street Y=0.06 up to vestibule)
    poolCurb.get(64).addBox(0.0, 0.035, 17.0, 8.0, 0.07, 4.0, shadeColor(colCream, 0.96), { groundY: 0.0 });
    // Beveled curb lip along Z = +18.92m on left/right wings
    poolCurb.get(32).addBox(-13.0, 0.09, 18.92, 18.0, 0.18, 0.16, shadeColor(colSand, 0.9), { groundY: 0.0 });
    poolCurb.get(32).addBox(13.0, 0.09, 18.92, 18.0, 0.18, 0.16, shadeColor(colSand, 0.9), { groundY: 0.0 });

    // Yellow/amber tactile wheelchair corner ramps at Av. Rafael Sanzio edge
    for (const rx of [-3.6, 3.6, -20.6, 20.6]) {
      const m = poolCurb.get(160);
      m.addBox(rx, 0.08, 18.55, 1.4, 0.02, 0.72, colTactile, { groundY: 0.0 });
      for (let d = -2; d <= 2; d++) {
        m.addBox(rx + d * 0.24, 0.095, 18.55, 0.08, 0.02, 0.52, shadeColor(colTactile, 0.9), { groundY: 0.0 });
      }
    }

    // Perimeter East, West, and North 0.16m raised curbs
    poolCurb.get(32).addBox(-20.75, curbH * 0.5, -0.5, 2.5, curbH, 35.0, colCurb, { groundY: 0.0 });
    poolCurb.get(32).addBox(20.75, curbH * 0.5, -0.5, 2.5, curbH, 35.0, colCurb, { groundY: 0.0 });
    poolCurb.get(32).addBox(0.0, curbH * 0.5, -17.5, 44.0, curbH, 3.0, colCurb, { groundY: 0.0 });

    // Flush side/north portal thresholds
    poolCurb.get(32).addBox(0.0, 0.04, -17.5, 5.6, 0.08, 3.0, shadeColor(colCream, 0.95), { groundY: 0.0 });
    poolCurb.get(32).addBox(20.75, 0.04, 0.0, 2.5, 0.08, 4.8, shadeColor(colCream, 0.95), { groundY: 0.0 });
    poolCurb.get(32).addBox(-20.75, 0.04, 0.0, 2.5, 0.08, 4.8, shadeColor(colCream, 0.95), { groundY: 0.0 });

    // Recessed concrete pavement joints along +Z banqueta
    for (let x = -20; x <= 20; x += 2.5) {
      if (Math.abs(x) < 3.8) continue;
      poolTrim.get(16).addBox(x, curbH + 0.004, 17.0, 0.05, 0.01, 3.8, shadeColor(colConcrete, 0.72), { groundY: 0.0 });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Perimeter_Walls_With_Open_Portals
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matLimestone, "perim_walls");
    const poolTrim = createPrimPool(grp, matBronze, "perim_mullions");
    const poolGlass = createPrimPool(grp, matWarmGlass, "perim_clerestory_glass");
    const poolWood = createPrimPool(grp, matParota, "perim_wood_louvers");

    // Helper: segmented wall with hollow central opening (NEVER blocks portal!)
    const addWallWithPortal = (cx, cz, length, wallH, portalW, portalH, yaw) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

      const sideW = (length - portalW) * 0.5;
      for (const side of [-1, 1]) {
        const lx = side * (portalW * 0.5 + sideW * 0.5);
        const [wx, wz] = xf(lx, 0);
        // Solid lower wall (Y: 0.06..6.4)
        poolWall.get(64).addBox(wx, 3.23, wz, sideW, 6.34, WALL_T, colCream, { yaw });
        // Baseboard plinth
        poolTrim.get(32).addBox(wx, 0.30, wz, sideW, 0.48, WALL_T + 0.14, colSteel, { yaw });
        // Mid-band sandstone stringcourse
        poolWall.get(32).addBox(wx, 6.35, wz, sideW, 0.36, WALL_T + 0.18, colSand, { yaw });
        // Upper parapet band (Y: 9.6..10.6)
        poolWall.get(32).addBox(wx, 10.1, wz, sideW, 1.0, WALL_T, colCream, { yaw });
        // Exterior & interior cornice molding
        poolWall.get(64).addCorniceProfile(wx, 10.45, wz, sideW + 0.1, 0.35, null, shadeColor(colSand, 1.02), { yaw, height: 0.34, zOffset: WALL_T * 0.5 });

        // Warm-tinted clerestory glass band (Y: 6.53..9.6)
        poolGlass.get(32).addBox(wx, 8.06, wz, sideW - 0.3, 3.07, 0.08, colAmber, { yaw });
        // Vertical bronze mullions + parota exterior louver fins across clerestory
        const nMul = Math.max(3, Math.round(sideW / 1.8));
        for (let i = 0; i <= nMul; i++) {
          const mlx = side * (portalW * 0.5 + 0.15 + (i / nMul) * (sideW - 0.3));
          const [mx, mz] = xf(mlx, 0);
          poolTrim.get(24).addBox(mx, 8.06, mz, 0.09, 3.12, 0.24, colSteel, { yaw });
          if (i < nMul) {
            const [lx2, lz2] = xf(mlx + ((sideW - 0.3) / nMul) * 0.5, 0.32);
            poolWood.get(24).addBox(lx2, 8.06, lz2, 0.08, 2.95, 0.22, colWood, { yaw });
          }
        }
      }

      // Transom lintel strictly ABOVE the open portal (Y: portalH..10.6)
      const transomH = ROOF_Y - portalH;
      const [tx, tz] = xf(0, 0);
      poolWall.get(64).addBox(tx, portalH + transomH * 0.5, tz, portalW + 0.08, transomH, WALL_T, colCream, { yaw });
      poolWall.get(48).addBox(tx, portalH + 0.28, tz, portalW + 0.5, 0.56, WALL_T + 0.24, colSand, { yaw });
      // Clerestory glazing recessed above the portal
      poolGlass.get(32).addBox(tx, 8.06, tz, portalW - 0.4, 2.9, 0.08, colAmber, { yaw });
      for (let m = -2; m <= 2; m++) {
        const [mx, mz] = xf(m * (portalW * 0.2), 0);
        poolTrim.get(24).addBox(mx, 8.06, mz, 0.08, 2.9, 0.22, colSteel, { yaw });
      }
      // Left/right sculpted portal jambs (completely clear of inner opening width!)
      for (const side of [-1, 1]) {
        const [jx, jz] = xf(side * (portalW * 0.5 + 0.22), 0);
        poolTrim.get(32).addBox(jx, portalH * 0.5, jz, 0.44, portalH, WALL_T + 0.28, colSteel, { yaw });
        poolWall.get(32).addBox(jx, portalH * 0.5, jz, 0.28, portalH - 0.16, WALL_T + 0.36, shadeColor(colSand, 1.04), { yaw });
      }
    };

    // South (+Z) main street-facing facade wall (Av. Rafael Sanzio) — 5.6m x 4.6m open portal!
    addWallWithPortal(0, Z_SOUTH, HALFX * 2, ROOF_Y, 5.6, 4.66, 0);
    // North (-Z) rear gallery wall — 5.2m x 4.4m open portal
    addWallWithPortal(0, Z_NORTH, HALFX * 2, ROOF_Y, 5.2, 4.46, Math.PI);
    // East (+X) concourse wall — 4.4m x 4.2m open portal
    addWallWithPortal(HALFX, -0.5, 31.0, ROOF_Y, 4.4, 4.26, -Math.PI * 0.5);
    // West (-X) terrace wall — 4.4m x 4.2m open portal
    addWallWithPortal(-HALFX, -0.5, 31.0, ROOF_Y, 4.4, 4.26, Math.PI * 0.5);

    // Exterior corner architectural stone buttress fins
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (HALFX + 0.15);
        const cz = sz > 0 ? Z_SOUTH + 0.15 : Z_NORTH - 0.15;
        poolWall.get(64).addBox(cx, ROOF_Y * 0.5 + 0.1, cz, 1.15, ROOF_Y + 0.2, 1.15, colSand, { groundY: 0.0 });
        poolTrim.get(32).addBox(cx, 0.45, cz, 1.28, 0.9, 1.28, colSteel, { groundY: 0.0 });
        poolWall.get(32).addBox(cx, ROOF_Y + 0.28, cz, 1.32, 0.36, 1.32, colCream, { groundY: 0.0 });
      }
    }

    // Subtle exterior signage fascia on South (+Z) facade (strictly above portal lintel!)
    poolTrim.get(32).addBox(0, 5.65, Z_SOUTH + 0.52, 14.2, 0.95, 0.28, colJade, { groundY: 0.0 });
    poolTrim.get(32).addBox(0, 5.15, Z_SOUTH + 0.58, 14.4, 0.10, 0.36, colBronze, { groundY: 0.0 });
    poolTrim.get(32).addBox(0, 6.15, Z_SOUTH + 0.58, 14.4, 0.10, 0.36, colBronze, { groundY: 0.0 });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal + cantilevered marquee facing +Z)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matLimestone, "ent_stone");
    const poolMetal = createPrimPool(grp, matBronze, "ent_metal");
    const poolWood = createPrimPool(grp, matParota, "ent_wood_soffit");
    const poolGlass = createPrimPool(grp, matWarmGlass, "ent_glass_doors");
    const poolLight = createPrimPool(grp, matWarmOled, "ent_warm_oled");

    // Cantilevered sculptural entrance marquee extending Z: +15.0 -> +17.8m (above Y=4.66m opening)
    poolMetal.get(64).addBox(0, 4.92, 16.45, 9.2, 0.38, 2.95, colSteel, { groundY: 0.0 });
    poolMetal.get(32).addBox(0, 5.14, 16.45, 9.36, 0.08, 3.08, colBronze, { groundY: 0.0 });
    poolWood.get(32).addBox(0, 4.71, 16.42, 8.6, 0.05, 2.65, colWood, { groundY: 0.0 });

    // Recessed warm-amber linear LED soffit bars inside marquee
    for (const lz of [15.65, 16.45, 17.25]) {
      poolLight.get(32).addBox(0, 4.67, lz, 6.2, 0.04, 0.14, colAmberBright, { groundY: 0.0 });
    }

    // Exterior grand portal flanking columns (outside the 5.6m clear doorway!)
    for (const side of [-1, 1]) {
      const cx = side * 3.85;
      poolStone.get(160).addCylinder(cx, 0.16, 17.2, 0.42, 0.38, 0.45, 14, colSand, { groundY: 0.0 });
      poolStone.get(400).addCylinder(cx, 0.61, 17.2, 0.33, 0.30, 4.08, 12, colCream, { flutes: 12, fluteDepth: 0.08, groundY: 0.0 });
      poolMetal.get(80).addCylinder(cx, 4.55, 17.2, 0.35, 0.40, 0.18, 12, colBronze, { groundY: 0.0 });
    }

    // Diagonal bronze tension rods supporting the cantilevered marquee
    for (const side of [-1, 1]) {
      poolMetal.get(120).addTube(
        [[side * 3.85, 7.2, 15.25], [side * 3.85, 5.10, 17.6]],
        0.045,
        8,
        colBronze,
        { groundY: 0.0 }
      );
    }

    // Hollow interior vestibule side framing (Z: +15.0 -> +9.0, 6.0m clear walkable depth!)
    // Placed at X = +-3.35 so the entire X in [-2.8, +2.8] doorway corridor stays 100% unobstructed!
    for (const side of [-1, 1]) {
      poolMetal.get(64).addBox(side * 3.15, 2.36, 14.5, 0.18, 4.6, 1.0, colSteel, { groundY: 0.0 });
      // Folded-open glass storefront pocket doors recessed flush against side walls
      poolGlass.get(32).addBox(side * 2.95, 2.26, 13.7, 0.06, 4.35, 1.4, colAmber, { groundY: 0.0 });
      poolMetal.get(32).addBox(side * 2.95, 1.15, 13.05, 0.08, 1.2, 0.08, colBronze, { groundY: 0.0 });
    }

    // Flanking stone welcome pylons outside opening (X = +-4.5, Z = +15.7)
    for (const side of [-1, 1]) {
      poolStone.get(48).addBox(side * 4.95, 1.15, 15.9, 0.55, 2.0, 0.42, colSand, { groundY: 0.0 });
      poolMetal.get(24).addBox(side * 4.95, 1.25, 16.13, 0.42, 1.1, 0.06, colJade, { groundY: 0.0 });
      poolLight.get(16).addBox(side * 4.95, 2.18, 15.9, 0.58, 0.08, 0.45, colAmberBright, { groundY: 0.0 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolCol = createPrimPool(grp, matLimestone, "struct_columns");
    const poolArch = createPrimPool(grp, matLimestone, "struct_arches");
    const poolTrim = createPrimPool(grp, matBronze, "struct_col_trim");

    const colXs = [-10.5, 10.5];
    const colZs = [-12.0, -7.2, -2.4, 2.4, 7.2, 12.0];

    for (const cx of colXs) {
      for (const cz of colZs) {
        // Stepped bronze-banded plinth resting on floor Y=0.06
        poolTrim.get(64).addBox(cx, FLOOR_TOP + 0.14, cz, 1.06, 0.28, 1.06, colSteel, { groundY: 0.0 });
        poolCol.get(64).addBox(cx, FLOOR_TOP + 0.56, cz, 0.90, 0.56, 0.90, colSand, { groundY: 0.0 });
        poolTrim.get(32).addBox(cx, FLOOR_TOP + 0.86, cz, 0.96, 0.08, 0.96, colBronze, { groundY: 0.0 });

        // Lower fluted limestone shaft rising to mezzanine level (Y: 0.92..5.4)
        poolCol.get(450).addCylinder(cx, FLOOR_TOP + 0.90, cz, 0.36, 0.33, 4.48, 12, colCream, {
          flutes: 14,
          fluteDepth: 0.075,
          groundY: 0.0,
        });
        // Mezzanine capital ring
        poolTrim.get(64).addBox(cx, MEZZ_Y, cz, 0.98, 0.22, 0.98, colBronze, { groundY: 0.0 });

        // Upper fluted shaft rising to skylight springing beam (Y: 5.52..9.8)
        poolCol.get(420).addCylinder(cx, MEZZ_Y + 0.12, cz, 0.32, 0.29, 4.28, 12, colCream, {
          flutes: 12,
          fluteDepth: 0.07,
          groundY: 0.0,
        });
        // Upper capital block
        poolCol.get(64).addBox(cx, 9.95, cz, 0.88, 0.32, 0.88, colSand, { groundY: 0.0 });
        poolTrim.get(32).addBox(cx, 10.14, cz, 0.98, 0.10, 0.98, colBronze, { groundY: 0.0 });
      }

      // Sweeping semicircular longitudinal arcade arches spanning between columns (upper tier)
      const yawAlongZ = Math.PI * 0.5;
      for (let i = 0; i < colZs.length - 1; i++) {
        const zMid = (colZs[i] + colZs[i + 1]) * 0.5;
        poolArch.get(520).addArch(cx, 8.2, zMid, 4.8, 2.35, 0.62, 0.42, 16, colCream, {
          yaw: yawAlongZ,
          spandrel: true,
          keystone: true,
          groundY: 0.0,
        });
      }

      // Continuous springing beam crowning the upper arcade
      poolCol.get(64).addBox(cx, 10.48, 0.0, 0.78, 0.42, 26.8, colSand, { groundY: 0.0 });
    }

    // Grand transverse crossing arches spanning X in [-10.5, +10.5] at N & S ends of atrium
    for (const tz of [-12.0, 12.0]) {
      poolArch.get(600).addArch(0, 7.6, tz, 21.0, 3.0, 0.68, 0.55, 22, shadeColor(colCream, 0.96), {
        spandrel: false,
        keystone: true,
        groundY: 0.0,
      });
    }

    // Secondary wall pilasters along East/West perimeter
    for (const wx of [-HALFX + 0.35, HALFX - 0.35]) {
      for (const wz of [-12.0, -7.2, 7.2, 12.0]) {
        poolCol.get(64).addBox(wx, 5.2, wz, 0.52, 10.2, 0.68, colSand, { groundY: 0.0 });
        poolTrim.get(32).addBox(wx, 0.35, wz, 0.62, 0.6, 0.78, colSteel, { groundY: 0.0 });
      }
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matLimestone, "mezz_slab");
    const poolWood = createPrimPool(grp, matParota, "mezz_wood");
    const poolMetal = createPrimPool(grp, matBronze, "mezz_rails");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mezz_glass_guards");

    const slabT = 0.42;
    const slabCenterY = MEZZ_Y - slabT * 0.5;

    // West gallery mezzanine wing (X in [-19.2, -10.5], Z in [-15.7, +14.7])
    poolSlab.get(64).addBox(-14.85, slabCenterY, -0.5, 8.7, slabT, 30.4, colCream, { groundY: 0.0 });
    poolWood.get(32).addBox(-14.85, MEZZ_Y + 0.015, -0.5, 8.5, 0.03, 30.2, shadeColor(colWood, 0.96), { groundY: 0.0 });
    // East gallery mezzanine wing (X in [+10.5, +19.2], Z in [-15.7, +14.7])
    poolSlab.get(64).addBox(14.85, slabCenterY, -0.5, 8.7, slabT, 30.4, colCream, { groundY: 0.0 });
    poolWood.get(32).addBox(14.85, MEZZ_Y + 0.015, -0.5, 8.5, 0.03, 30.2, shadeColor(colWood, 0.96), { groundY: 0.0 });
    // North connecting mezzanine bridge (X in [-10.5, +10.5], Z in [-15.7, -9.8])
    poolSlab.get(64).addBox(0, slabCenterY, -12.75, 21.0, slabT, 5.9, colCream, { groundY: 0.0 });
    poolWood.get(32).addBox(0, MEZZ_Y + 0.015, -12.75, 20.8, 0.03, 5.7, shadeColor(colWood, 0.96), { groundY: 0.0 });

    // Sculpted bronze edge fascia wrapping the atrium opening
    poolMetal.get(32).addBox(-10.5, MEZZ_Y - 0.16, 2.35, 0.22, 0.56, 24.4, colBronze, { groundY: 0.0 });
    poolMetal.get(32).addBox(10.5, MEZZ_Y - 0.16, 2.35, 0.22, 0.56, 24.4, colBronze, { groundY: 0.0 });
    poolMetal.get(32).addBox(0, MEZZ_Y - 0.16, -9.8, 21.2, 0.56, 0.22, colBronze, { groundY: 0.0 });

    // Continuous glass & bronze guardrails along mezzanine atrium edge
    const addGuardrail = (x0, z0, x1, z1, yTop) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(-dz, dx);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      // Glass panel
      poolGlass.get(32).addBox(mx, yTop + 0.55, mz, len - 0.1, 0.96, 0.04, colAmber, { yaw });
      // Top bronze handrail tube
      poolMetal.get(80).addTube([[x0, yTop + 1.08, z0], [x1, yTop + 1.08, z1]], 0.038, 8, colBronze, { groundY: 0.0 });
      // Vertical stanchion posts
      const nPosts = Math.max(2, Math.round(len / 2.2));
      for (let i = 0; i <= nPosts; i++) {
        const t = i / nPosts;
        const px = x0 + dx * t;
        const pz = z0 + dz * t;
        poolMetal.get(48).addCylinder(px, yTop, pz, 0.028, 0.026, 1.08, 8, colSteel, { groundY: 0.0 });
      }
    };

    // Guardrail segments (leaving openings at the twin staircase arrivals at X = -8.6 / +8.6)
    addGuardrail(-10.5, -9.8, -10.5, 14.5, MEZZ_Y);
    addGuardrail(10.5, -9.8, 10.5, 14.5, MEZZ_Y);
    addGuardrail(-5.8, -9.8, 5.8, -9.8, MEZZ_Y);
    addGuardrail(-10.5, -9.8, -8.8, -9.8, MEZZ_Y);
    addGuardrail(8.8, -9.8, 10.5, -9.8, MEZZ_Y);

    // Twin open architectural dog-leg staircases flanking the North atrium (West & East)
    const buildOpenStair = (anchorX, dirX) => {
      const stepsPerFlight = 15;
      const treadW = 2.4;
      const treadD = 0.34;
      const riseTotal = MEZZ_Y - FLOOR_TOP;
      const halfRise = riseTotal * 0.5;
      const startZ = -3.8;
      const flightLen = stepsPerFlight * treadD;

      // Flight 1: climbing North (-Z) from Y=0.06 to mid-landing
      for (let i = 0; i < stepsPerFlight; i++) {
        const ty = FLOOR_TOP + ((i + 1) / stepsPerFlight) * halfRise;
        const tz = startZ - i * treadD;
        poolWood.get(32).addBox(anchorX, ty - 0.04, tz, treadW, 0.08, treadD + 0.04, colWood, { groundY: 0.0 });
      }
      // Mid-landing platform
      const landZ = startZ - flightLen - 1.1;
      const landY = FLOOR_TOP + halfRise;
      poolSlab.get(32).addBox(anchorX, landY - 0.12, landZ, treadW + 0.4, 0.24, 2.2, colSand, { groundY: 0.0 });
      // Support column under landing
      poolMetal.get(48).addCylinder(anchorX, FLOOR_TOP, landZ, 0.16, 0.14, landY - 0.24, 10, colSteel, { groundY: 0.0 });

      // Flight 1 steel stringers & bronze handrails
      for (const sOff of [-treadW * 0.48, treadW * 0.48]) {
        const sx = anchorX + sOff;
        poolMetal.get(96).addTube(
          [[sx, FLOOR_TOP + 0.05, startZ + 0.1], [sx, landY - 0.08, landZ + 1.0]],
          0.075,
          8,
          colSteel,
          { groundY: 0.0 }
        );
        poolMetal.get(96).addTube(
          [[sx, FLOOR_TOP + 0.98, startZ + 0.1], [sx, landY + 0.96, landZ + 1.0]],
          0.036,
          8,
          colBronze,
          { groundY: 0.0 }
        );
      }

      // Flight 2: climbing from mid-landing up to mezzanine bridge edge at Z = -9.8
      const endZ = -9.8;
      const f2Steps = 14;
      for (let i = 0; i < f2Steps; i++) {
        const t = (i + 1) / f2Steps;
        const ty = landY + t * halfRise;
        const tx = anchorX + dirX * (t * 0.0); // straight extension north-ward
        const tz = landZ + 0.3 + (endZ - (landZ + 0.3)) * t;
        poolWood.get(32).addBox(tx, ty - 0.04, tz, treadW, 0.08, 0.30, colWood, { groundY: 0.0 });
      }
      for (const sOff of [-treadW * 0.48, treadW * 0.48]) {
        const sx = anchorX + sOff;
        poolMetal.get(96).addTube(
          [[sx, landY - 0.06, landZ + 0.2], [sx, MEZZ_Y - 0.08, endZ]],
          0.075,
          8,
          colSteel,
          { groundY: 0.0 }
        );
        poolMetal.get(96).addTube(
          [[sx, landY + 0.96, landZ + 0.2], [sx, MEZZ_Y + 0.98, endZ]],
          0.036,
          8,
          colBronze,
          { groundY: 0.0 }
        );
      }
    };

    buildOpenStair(-7.3, 1);
    buildOpenStair(7.3, -1);

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolSlab = createPrimPool(grp, matLimestone, "ceil_coffers");
    const poolSteel = createPrimPool(grp, matBronze, "skylight_ribs");
    const poolWood = createPrimPool(grp, matParota, "ceil_wood_baffles");
    const poolGlass = createPrimPool(grp, matWarmGlass, "skylight_glass");

    // Flat coffered roof wings over West, East, North, and South perimeter bands
    poolSlab.get(64).addBox(-15.0, ROOF_Y + 0.25, -0.5, 9.5, 0.5, 31.5, colCream, { groundY: 0.0 });
    poolSlab.get(64).addBox(15.0, ROOF_Y + 0.25, -0.5, 9.5, 0.5, 31.5, colCream, { groundY: 0.0 });
    poolSlab.get(64).addBox(0, ROOF_Y + 0.25, -13.9, 21.0, 0.5, 4.6, colCream, { groundY: 0.0 });
    poolSlab.get(64).addBox(0, ROOF_Y + 0.25, 13.5, 21.0, 0.5, 3.4, colCream, { groundY: 0.0 });

    // Coffered parota wood acoustic baffles on underside of mezzanine wings
    for (const side of [-1, 1]) {
      for (let z = -12.0; z <= 12.0; z += 1.6) {
        poolWood.get(32).addBox(side * 15.0, ROOF_Y - 0.14, z, 7.6, 0.24, 0.18, colWood, { groundY: 0.0 });
      }
      // Subtle rooftop HVAC screen housings (strictly inside Y <= 13.0m)
      poolSteel.get(48).addBox(side * 15.2, ROOF_Y + 1.05, -4.5, 3.6, 1.1, 4.8, shadeColor(colSteel, 1.1), { groundY: 0.0 });
      poolSlab.get(32).addBox(side * 15.2, ROOF_Y + 1.64, -4.5, 3.7, 0.08, 4.9, colSand, { groundY: 0.0 });
    }

    // Perimeter roof parapet wall around exterior footprint
    poolSlab.get(64).addCorniceProfile(0, ROOF_Y + 0.5, -0.5, 0, 0.36, null, colSand, {
      wrapRect: [HALFX * 2 + 0.2, 31.4],
      height: 0.55,
      groundY: 0.0,
    });

    // Dramatic barrel-vaulted atrium skylight spanning X in [-10.5, +10.5], Z in [-12.0, +12.0]
    // Rising from Y = 10.6m to apex Y = 13.85m (strictly inside heightY = 14.0m!)
    const vaultHalfW = 10.5;
    const vaultRise = 3.25;
    const vaultZ0 = -12.0;
    const vaultZ1 = 12.0;

    // Warm translucent arched skylight glazing shell
    addParametricPatch(
      poolGlass,
      36,
      24,
      (u, v) => {
        const ang = u * Math.PI;
        const x = -Math.cos(ang) * vaultHalfW;
        const y = ROOF_Y + Math.sin(ang) * vaultRise;
        const z = vaultZ0 + v * (vaultZ1 - vaultZ0);
        return [x, y, z];
      },
      (u, v) => shadeColor(colAmber, 0.90 + 0.14 * Math.sin(u * Math.PI) + 0.04 * Math.cos(v * TAU * 4)),
      { groundY: 0.0, aoStrength: 0.12, uvScaleU: 8, uvScaleV: 12 }
    );

    // Sculpted arched steel skylight ribs every 3.0m along Z
    for (let z = vaultZ0; z <= vaultZ1 + 0.01; z += 3.0) {
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const ang = (k / 24) * Math.PI;
        pts.push([-Math.cos(ang) * vaultHalfW, ROOF_Y + Math.sin(ang) * vaultRise - 0.18, z]);
      }
      poolSteel.get(320).addTube(pts, 0.16, 8, colSteel, { groundY: 0.0 });
      // Tie-rod chord & king post bracing under each arch rib
      poolSteel.get(64).addTube(
        [[-vaultHalfW + 0.4, ROOF_Y + 0.1, z], [vaultHalfW - 0.4, ROOF_Y + 0.1, z]],
        0.045,
        6,
        colBronze,
        { groundY: 0.0 }
      );
      poolSteel.get(48).addCylinder(0, ROOF_Y + 0.1, z, 0.04, 0.04, vaultRise - 0.25, 6, colBronze, { groundY: 0.0 });
    }

    // Longitudinal steel skylight purlins
    for (let j = 1; j <= 7; j++) {
      const ang = (j / 8) * Math.PI;
      const px = -Math.cos(ang) * vaultHalfW;
      const py = ROOF_Y + Math.sin(ang) * vaultRise - 0.10;
      poolSteel.get(120).addTube([[px, py, vaultZ0], [px, py, vaultZ1]], 0.075, 6, colBronze, { groundY: 0.0 });
    }

    // Arched north & south gable glazing infill closing the ends of the vault
    for (const gz of [vaultZ0, vaultZ1]) {
      for (let i = -9; i <= 9; i += 2) {
        const x = i * 1.05;
        const frac = clamp(1 - (x * x) / (vaultHalfW * vaultHalfW), 0.05, 1.0);
        const h = Math.sqrt(frac) * vaultRise;
        poolSteel.get(32).addBox(x, ROOF_Y + h * 0.5, gz, 0.10, h, 0.16, colSteel, { groundY: 0.0 });
      }
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const pools = {
      stone: createPrimPool(grp, matLimestone, "fix_stone"),
      wood: createPrimPool(grp, matParota, "fix_wood"),
      metal: createPrimPool(grp, matBronze, "fix_metal"),
      light: createPrimPool(grp, matWarmOled, "fix_sign_oled"),
    };
    const poolBot = createPrimPool(grp, matBotanical, "fix_trees");

    // Food vendor stall bays lining West (X = -17.4) and East (X = +17.4) perimeter walls
    // Carefully skipping the open East/West portals at Z in [-2.2, +2.2]!
    for (const side of [-1, 1]) {
      const stallX = side * 17.5;
      const stallYaw = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (const sz of [-10.8, -5.8, 5.8, 10.8]) {
        const accent = (Math.round(sz) % 2 === 0) ? colJade : colTerra;
        addFoodStallFront(pools, stallX, sz, stallYaw, 4.6, colCream, colWood, colBronze, accent, colAmberBright, colCream);
      }
    }

    // North wall hero vendor kiosks flanking the North portal (X = -10.5 and +10.5, Z = -14.0)
    for (const kx of [-10.5, 10.5]) {
      addFoodStallFront(pools, kx, -14.0, 0, 5.6, colCream, colWood, colBronze, colJade, colAmberBright, colCream);
    }

    // Central ground-level double-sided banquette planter booth islands
    // Strictly kept OUTSIDE the entrance_main clear corridor (X in [-3.4, +3.4], Z in [+8.5, +18.5])!
    addLongBoothSet(pools, 0, FLOOR_TOP, -4.5, 5.6, colSand, colWood, colJade, colAmber, colBronze);
    addLongBoothSet(pools, 0, FLOOR_TOP, 3.2, 5.6, colSand, colWood, colJade, colAmber, colBronze);

    // Lush sculpted indoor Ficus/olive trees strictly INSIDE the raised planter booth boxes!
    poolBot.get(2200).addTreeCluster(0, FLOOR_TOP + 0.96, -4.5, 2, 1.8, 4.0, colWoodDark, colFoliage, { seed: 1901, trunkSegs: 7, canopyLatSegs: 6, canopyLonSegs: 8, groundY: FLOOR_TOP });
    poolBot.get(2200).addTreeCluster(0, FLOOR_TOP + 0.96, 3.2, 2, 1.8, 4.0, colWoodDark, shadeColor(colFoliage, 1.06), { seed: 1902, trunkSegs: 7, canopyLatSegs: 6, canopyLonSegs: 8, groundY: FLOOR_TOP });

    // Ground-level dining table clusters flanking the central aisle (leaving >= 3.2m clear paths!)
    const groundTables = [
      [-6.8, 1.8], [-6.8, 5.4], [-6.8, 9.2],
      [6.8, 1.8], [6.8, 5.4], [6.8, 9.2],
      [-13.5, -3.5], [-13.5, 2.5], [-13.5, 8.5],
      [13.5, -3.5], [13.5, 2.5], [13.5, 8.5],
    ];
    groundTables.forEach(([tx, tz], i) => {
      const uph = i % 3 === 0 ? colJade : i % 3 === 1 ? colAmber : colTerra;
      addDiningSet(pools, tx, FLOOR_TOP, tz, (i % 2) * 0.28, colWood, colBronze, uph, colCream);
    });

    // Mezzanine dining sets along West, East, and North upper galleries
    const mezzTables = [
      [-14.8, -8.5], [-14.8, -3.5], [-14.8, 2.0], [-14.8, 7.5],
      [14.8, -8.5], [14.8, -3.5], [14.8, 2.0], [14.8, 7.5],
      [-3.5, -13.0], [0.0, -13.0], [3.5, -13.0],
    ];
    mezzTables.forEach(([tx, tz], i) => {
      const uph = i % 2 === 0 ? colJade : colAmber;
      addDiningSet(pools, tx, MEZZ_Y + 0.03, tz, (i % 3) * 0.22, colWood, colBronze, uph, colCream);
    });

    // Menu / directory totems & recycling consoles near portal flanks (never blocking doorways!)
    for (const [cx, cz] of [[-5.6, 12.2], [5.6, 12.2], [-5.2, -10.8], [5.2, -10.8]]) {
      pools.metal.get(48).addBox(cx, FLOOR_TOP + 0.95, cz, 0.72, 1.9, 0.24, colSteel, { groundY: 0.0 });
      pools.light.get(24).addBox(cx, FLOOR_TOP + 1.15, cz + (cz > 0 ? 0.13 : -0.13), 0.56, 1.05, 0.04, colAmberBright, { groundY: 0.0 });
      pools.metal.get(24).addBox(cx, FLOOR_TOP + 0.08, cz, 0.84, 0.16, 0.42, colBronze, { groundY: 0.0 });
    }

    // Exterior Av. Rafael Sanzio front banqueta benches, bollards, streetlamps & tree planters
    for (const side of [-1, 1]) {
      // Planter boxes with sidewalk Jacaranda/Ficus-style shade trees (strictly on banqueta, far from doorway)
      const px = side * 14.5;
      pools.stone.get(64).addBox(px, 0.16 + 0.24, 17.2, 2.2, 0.48, 2.2, colSand, { groundY: 0.0 });
      pools.wood.get(24).addBox(px, 0.16 + 0.46, 17.2, 1.9, 0.08, 1.9, shadeColor(colWood, 0.48), { groundY: 0.0 });
      poolBot.get(2400).addTreeCluster(px, 0.62, 17.2, 1, 0.2, 5.2, colWoodDark, colFoliage, { seed: 1910 + side, trunkSegs: 7, canopyLatSegs: 6, canopyLonSegs: 8, groundY: 0.16 });

      // Outdoor sculpted wood/steel bench
      const bx = side * 8.6;
      pools.metal.get(32).addBox(bx - 0.8, 0.34, 16.9, 0.12, 0.36, 0.52, colSteel, { groundY: 0.0 });
      pools.metal.get(32).addBox(bx + 0.8, 0.34, 16.9, 0.12, 0.36, 0.52, colSteel, { groundY: 0.0 });
      pools.wood.get(32).addBox(bx, 0.54, 16.9, 2.0, 0.08, 0.56, colWood, { groundY: 0.0 });
      pools.wood.get(32).addBox(bx, 0.82, 16.66, 2.0, 0.32, 0.08, colWood, { groundY: 0.0 });

      // Exterior tall pedestrian lamps flanking frontage
      addFloorLampOrBollard(pools, side * 6.2, 0.16, 18.2, 4.1, colSteel, colAmberBright, true);
      addFloorLampOrBollard(pools, side * 18.4, 0.16, 18.2, 4.1, colSteel, colAmberBright, true);
      // Warm bollards lining the flush entrance apron edge
      addFloorLampOrBollard(pools, side * 4.2, 0.16, 18.2, 0.92, colSteel, colAmberBright, false);
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolLight = createPrimPool(grp, matWarmOled, "cove_warm_amber");
    const poolMetal = createPrimPool(grp, matBronze, "cove_brass_fixtures");

    // Continuous indirect warm-amber coves under mezzanine edge fascia
    poolLight.get(32).addBox(-10.35, MEZZ_Y - 0.34, 2.35, 0.14, 0.10, 24.0, colAmberBright, { groundY: 0.0 });
    poolLight.get(32).addBox(10.35, MEZZ_Y - 0.34, 2.35, 0.14, 0.10, 24.0, colAmberBright, { groundY: 0.0 });
    poolLight.get(32).addBox(0, MEZZ_Y - 0.34, -9.65, 20.6, 0.10, 0.14, colAmberBright, { groundY: 0.0 });

    // Continuous upper atrium cornice cove strips along springing beams
    for (const side of [-1, 1]) {
      poolLight.get(32).addBox(side * 10.05, ROOF_Y - 0.18, 0.0, 0.18, 0.12, 25.0, colAmberBright, { groundY: 0.0 });
      poolLight.get(32).addBox(side * 14.85, ROOF_Y - 0.04, 0.0, 0.24, 0.06, 26.0, colAmber, { groundY: 0.0 });
    }

    // Suspended sculptural bronze-and-amber ring pendant chandeliers inside the grand atrium
    for (const cz of [-6.0, 0.0, 6.0]) {
      const cy = 8.45;
      // Outer ring housing & glowing inner amber LED ring
      poolMetal.get(280).addRing(0, cy, cz, 2.38, 2.52, 0.18, 28, colBronze, { groundY: 0.0 });
      poolLight.get(280).addRing(0, cy - 0.04, cz, 2.40, 2.50, 0.06, 28, colAmberBright, { groundY: 0.0 });
      // Secondary concentric inner ring
      poolMetal.get(220).addRing(0, cy - 0.65, cz, 1.25, 1.37, 0.14, 24, colBronze, { groundY: 0.0 });
      poolLight.get(220).addRing(0, cy - 0.69, cz, 1.27, 1.35, 0.05, 24, colAmberBright, { groundY: 0.0 });
      // 4 suspension cables rising to skylight tie beams
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        poolMetal.get(64).addTube(
          [[Math.cos(a) * 2.45, cy + 0.18, cz + Math.sin(a) * 2.45], [Math.cos(a) * 2.45, ROOF_Y + 0.12, cz + Math.sin(a) * 2.45]],
          0.018,
          6,
          colSteel,
          { groundY: 0.0 }
        );
      }
      // Pendant warm amber orb accents beneath chandelier center
      poolLight.get(160).addSphere(0, cy - 0.72, cz, 0.24, 0.24, 0.24, 8, 12, colAmberBright, { groundY: 0.0 });
    }

    // Wall-mounted warm bronze sconces along interior structural columns (Y = 3.2m)
    for (const sx of [-10.5, 10.5]) {
      for (const sz of [-7.2, -2.4, 2.4, 7.2]) {
        const innerX = sx < 0 ? sx + 0.42 : sx - 0.42;
        poolMetal.get(40).addCylinder(innerX, 3.0, sz, 0.09, 0.11, 0.36, 8, colBronze, { groundY: 0.0 });
        poolLight.get(64).addCylinder(innerX, 3.36, sz, 0.08, 0.08, 0.18, 8, colAmberBright, { groundY: 0.0 });
        poolLight.get(64).addCylinder(innerX, 2.86, sz, 0.08, 0.08, 0.14, 8, colAmberBright, { groundY: 0.0 });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble exact scene hierarchy under rootName
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [];
  for (const req of entry.requiredParts) {
    if (req !== rootName) childNames.push(req);
  }
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childNodeIndices = childNames.map((n) => {
    const idx = nodeMap.get(n);
    if (idx === undefined) throw new Error(`Missing built node for "${n}"`);
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 15.0,
        widthM: 5.6,
        heightM: 4.6,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ id: entry.id, ...stats }));
}

buildI19();
