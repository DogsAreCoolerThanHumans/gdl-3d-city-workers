#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C163
 * Av Lopez Mateos Sur Corredor Plaza del Sol (Guadalajara / Zapopan)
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
const SHARD_ID = "C163";
const BUILDER_NAME = "build_C163.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Adolfo Lopez Mateos Sur";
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
  const aoStr = opts.aoStrength ?? 0.36;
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
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.26, 1.06));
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

function addBeveledSlab(pool, cx, cz, sx, sz, y0, y1, bevel, colTop, colSide, groundY = 0.0) {
  const mb = pool.get(128);
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  const bx = Math.max(0.02, Math.min(bevel, hx * 0.4));
  const bz = Math.max(0.02, Math.min(bevel, hz * 0.4));
  const yb = y1 - Math.min(bevel * 0.85, (y1 - y0) * 0.45);

  const b00 = [cx - hx, y0, cz - hz];
  const b10 = [cx + hx, y0, cz - hz];
  const b11 = [cx + hx, y0, cz + hz];
  const b01 = [cx - hx, y0, cz + hz];

  const m00 = [cx - hx, yb, cz - hz];
  const m10 = [cx + hx, yb, cz - hz];
  const m11 = [cx + hx, yb, cz + hz];
  const m01 = [cx - hx, yb, cz + hz];

  const t00 = [cx - hx + bx, y1, cz - hz + bz];
  const t10 = [cx + hx - bx, y1, cz - hz + bz];
  const t11 = [cx + hx - bx, y1, cz + hz - bz];
  const t01 = [cx - hx + bx, y1, cz + hz - bz];

  // Vertical curb risers
  mb.addFlatQuad(b01, b11, m11, m01, colSide, { groundY }); // +Z
  mb.addFlatQuad(b10, b00, m00, m10, colSide, { groundY }); // -Z
  mb.addFlatQuad(b11, b10, m10, m11, colSide, { groundY }); // +X
  mb.addFlatQuad(b00, b01, m01, m00, colSide, { groundY }); // -X

  // Beveled chamfer strips
  const colChamfer = shadeColor(colTop, 0.94);
  mb.addFlatQuad(m01, m11, t11, t01, colChamfer, { groundY });
  mb.addFlatQuad(m10, m00, t00, t10, colChamfer, { groundY });
  mb.addFlatQuad(m11, m10, t10, t11, colChamfer, { groundY });
  mb.addFlatQuad(m00, m01, t01, t00, colChamfer, { groundY });

  // Top surface
  mb.addFlatQuad(t01, t11, t10, t00, colTop, { groundY });
}

function addWroughtBalcony(poolIron, poolSlab, cx, yFloor, cz, width, depth, sideSignZ, colIron, colSlab) {
  const mbS = poolSlab.get(64);
  const mbI = poolIron.get(512);
  const zMid = cz + sideSignZ * (depth * 0.5);
  const zFront = cz + sideSignZ * depth;

  mbS.addBox(cx, yFloor - 0.08, zMid, width, 0.16, depth, colSlab, { groundY: 0.16 });
  // Console corbels underneath
  const corbelCount = Math.max(2, Math.floor(width / 1.4));
  for (let i = 0; i < corbelCount; i++) {
    const t = corbelCount === 1 ? 0.5 : i / (corbelCount - 1);
    const lx = cx - width * 0.42 + t * width * 0.84;
    mbS.addBox(lx, yFloor - 0.24, cz + sideSignZ * (depth * 0.35), 0.16, 0.18, depth * 0.65, shadeColor(colSlab, 0.88), { groundY: 0.16 });
  }

  const railH = 0.98;
  // Top & bottom rails
  mbI.addBox(cx, yFloor + railH, zFront - sideSignZ * 0.04, width - 0.04, 0.055, 0.06, colIron, { groundY: 0.16 });
  mbI.addBox(cx, yFloor + 0.08, zFront - sideSignZ * 0.04, width - 0.04, 0.04, 0.05, colIron, { groundY: 0.16 });
  // Side rails
  mbI.addBox(cx - width * 0.5 + 0.03, yFloor + railH, zMid, 0.05, 0.055, depth, colIron, { groundY: 0.16 });
  mbI.addBox(cx + width * 0.5 - 0.03, yFloor + railH, zMid, 0.05, 0.055, depth, colIron, { groundY: 0.16 });

  const pickets = Math.max(6, Math.floor(width / 0.22));
  for (let i = 0; i <= pickets; i++) {
    const px = cx - width * 0.48 + (i / pickets) * (width * 0.96);
    mbI.addBox(px, yFloor + railH * 0.52, zFront - sideSignZ * 0.04, 0.028, railH - 0.06, 0.028, colIron, { groundY: 0.16 });
  }
  const sidePickets = Math.max(2, Math.floor(depth / 0.28));
  for (let i = 1; i < sidePickets; i++) {
    const pz = cz + sideSignZ * ((i / sidePickets) * depth);
    mbI.addBox(cx - width * 0.5 + 0.03, yFloor + railH * 0.52, pz, 0.028, railH - 0.06, 0.028, colIron, { groundY: 0.16 });
    mbI.addBox(cx + width * 0.5 - 0.03, yFloor + railH * 0.52, pz, 0.028, railH - 0.06, 0.028, colIron, { groundY: 0.16 });
  }
}

function addWindowBayZ(poolWall, poolFrame, poolGlass, cx, y0, zFace, bayW, winH, sideSignZ, colFrame, colGlass, colSill) {
  const winW = bayW * 0.66;
  const mbF = poolFrame.get(256);
  const mbG = poolGlass.get(64);
  const mbS = poolWall.get(128);

  const zRecess = zFace - sideSignZ * 0.18;
  const zSill = zFace + sideSignZ * 0.10;
  const zFrame = zFace - sideSignZ * 0.08;

  // Recessed warm glass pane
  mbG.addBox(cx, y0 + winH * 0.5, zRecess, winW - 0.08, winH - 0.08, 0.05, colGlass, { groundY: 0.16 });

  // Outer perimeter frame
  const ft = 0.09;
  mbF.addBox(cx, y0 + winH - ft * 0.5, zFrame, winW, ft, 0.14, colFrame, { groundY: 0.16 });
  mbF.addBox(cx, y0 + ft * 0.5, zFrame, winW, ft, 0.14, colFrame, { groundY: 0.16 });
  mbF.addBox(cx - winW * 0.5 + ft * 0.5, y0 + winH * 0.5, zFrame, ft, winH, 0.14, colFrame, { groundY: 0.16 });
  mbF.addBox(cx + winW * 0.5 - ft * 0.5, y0 + winH * 0.5, zFrame, ft, winH, 0.14, colFrame, { groundY: 0.16 });
  // Mullions
  mbF.addBox(cx, y0 + winH * 0.5, zFrame + sideSignZ * 0.02, 0.05, winH - 0.1, 0.06, colFrame, { groundY: 0.16 });
  mbF.addBox(cx, y0 + winH * 0.55, zFrame + sideSignZ * 0.02, winW - 0.1, 0.05, 0.06, colFrame, { groundY: 0.16 });

  // Sculpted stone sill and hood lintel
  mbS.addBox(cx, y0 - 0.06, zSill, winW + 0.28, 0.14, 0.34, colSill, { groundY: 0.16 });
  mbS.addBox(cx, y0 + winH + 0.08, zFace + sideSignZ * 0.08, winW + 0.24, 0.18, 0.28, shadeColor(colSill, 0.96), { groundY: 0.16 });
}

function addWindowBayX(poolWall, poolFrame, poolGlass, xFace, y0, cz, bayD, winH, sideSignX, colFrame, colGlass, colSill) {
  const winD = bayD * 0.64;
  const mbF = poolFrame.get(256);
  const mbG = poolGlass.get(64);
  const mbS = poolWall.get(128);

  const xRecess = xFace - sideSignX * 0.18;
  const xSill = xFace + sideSignX * 0.10;
  const xFrame = xFace - sideSignX * 0.08;

  mbG.addBox(xRecess, y0 + winH * 0.5, cz, 0.05, winH - 0.08, winD - 0.08, colGlass, { groundY: 0.16 });

  const ft = 0.09;
  mbF.addBox(xFrame, y0 + winH - ft * 0.5, cz, 0.14, ft, winD, colFrame, { groundY: 0.16 });
  mbF.addBox(xFrame, y0 + ft * 0.5, cz, 0.14, ft, winD, colFrame, { groundY: 0.16 });
  mbF.addBox(xFrame, y0 + winH * 0.5, cz - winD * 0.5 + ft * 0.5, 0.14, winH, ft, colFrame, { groundY: 0.16 });
  mbF.addBox(xFrame, y0 + winH * 0.5, cz + winD * 0.5 - ft * 0.5, 0.14, winH, ft, colFrame, { groundY: 0.16 });
  mbF.addBox(xFrame + sideSignX * 0.02, y0 + winH * 0.5, cz, 0.06, winH - 0.1, 0.05, colFrame, { groundY: 0.16 });
  mbF.addBox(xFrame + sideSignX * 0.02, y0 + winH * 0.55, cz, 0.06, 0.05, winD - 0.1, colFrame, { groundY: 0.16 });

  mbS.addBox(xSill, y0 - 0.06, cz, 0.34, 0.14, winD + 0.28, colSill, { groundY: 0.16 });
  mbS.addBox(xFace + sideSignX * 0.08, y0 + winH + 0.08, cz, 0.28, 0.18, winD + 0.24, shadeColor(colSill, 0.96), { groundY: 0.16 });
}

function buildC163() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C163_Av_Lopez_Mateos_Sur_Corredor_Plaza_Del_Sol");

  // Warm Zero-Blue PBR Materials tailored to Av. Lopez Mateos Sur / Plaza del Sol
  const matRoad = scene.addMaterial("Asfalto_Basalto_LopezMateos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_PlazaDelSol_Stucco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Parota_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Aluminio_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Comercial_Ambar", {
    baseColorFactor: [0.42, 0.34, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_C163", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Zero-Blue Linear Palette (matches WORK_QUEUE paletteHexes + warm Guadalajara complements)
  const colLimestone = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colStoneLight = hexToLinear("#C9BFA9");
  const colCantera = hexToLinear("#D5B994");
  const colIvory = hexToLinear("#EAE3D7");
  const colWarmTaupe = hexToLinear("#8B7E70");
  const colCharcoal = hexToLinear("#524D47");
  const colAsphalt = hexToLinear("#332F2C");
  const colAsphaltLight = hexToLinear("#443F3B");
  const colPlazaGold = hexToLinear("#D8914E");
  const colTerracotta = hexToLinear("#B85C3A");
  const colTerraDark = hexToLinear("#8E4228");
  const colParota = hexToLinear("#6B4226");
  const colBronze = hexToLinear("#9A6B3E");
  const colIronDark = hexToLinear("#25211E");
  const colTactileYellow = hexToLinear("#E6A82E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7C51");
  const colPrimavera = hexToLinear("#E8A838");
  const colJacarandaWarm = hexToLinear("#9C5D73"); // Warm mauve-plum (R > B, zero cool-blue bias)

  const nodeMap = new Map();

  // Exact Spatial Plan: 68.0m (X: -34..+34) x 18.0m (Y: 0..18) x 92.0m (Z: -46..+46)
  // - Central Av. Lopez Mateos Sur Blvd: Z in [-7.5, +7.5] (15m wide) with raised 0.16m camellon (Z in [-1.3, +1.3])
  // - North Banqueta (0.16m raised): X in [-29.5, +29.5], Z in [-37.5, -7.5]
  // - South Banqueta (0.16m raised): X in [-29.5, +29.5], Z in [+7.5, +36.5]
  // - +Z Front Street Apron: Z in [+36.5, +46.0] (9.5m wide)
  // - -Z Rear Service Street: Z in [-46.0, -37.5] (8.5m wide)
  // - Side Streets: X in [-34.0, -29.5] and [+29.5, +34.0]
  // - North Building Block: X in [-25.5, +25.5], Z in [-33.0, -11.5]
  // - South Building Block: X in [-25.5, +25.5], Z in [+11.5, +32.0]
  // - entrance_main: centered at (localX=0, localZ=+32.0), side="+Z", widthM=4.2, heightM=4.2, hollowDepthM=6.0 (Z=+26..+32)

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "c163_asphalt_lanes");
    const poolSidewalk = createPrimPool(grp, matConcrete, "c163_banquetas_curbs");
    const poolMark = createPrimPool(grp, matFacade, "c163_crosswalks_stripes");

    // Ground datum plate strictly at Y = 0.0000..0.012
    poolRoad.get(64).addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned central avenue asphalt (Z: -7.5..+7.5)
    addParametricPatch(
      poolRoad,
      68,
      14,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -7.5 + v * 15.0;
        const crown = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => ((Math.floor(u * 34) + Math.floor(v * 7)) % 2 === 0 ? colAsphalt : shadeColor(colAsphaltLight, 0.88)),
      { groundY: 0.0, uvScaleU: 17, uvScaleV: 4 }
    );

    // Front +Z crowned street apron (Z: +36.5..+46.0)
    addParametricPatch(
      poolRoad,
      68,
      10,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 36.5 + v * 9.5;
        const crown = 0.015 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => ((Math.floor(u * 34) + Math.floor(v * 5)) % 2 === 0 ? colAsphalt : shadeColor(colAsphaltLight, 0.86)),
      { groundY: 0.0, uvScaleU: 17, uvScaleV: 3 }
    );

    // Rear -Z street apron (Z: -46.0..-37.5)
    addParametricPatch(
      poolRoad,
      68,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -46.0 + v * 8.5;
        const crown = 0.014 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      () => colAsphalt,
      { groundY: 0.0, uvScaleU: 17, uvScaleV: 2.5 }
    );

    // North & South 0.16m raised concrete banquetas with beveled curbs
    addBeveledSlab(poolSidewalk, 0, -22.5, 59.0, 30.0, 0.0, 0.16, 0.09, colLimestone, colStone, 0.0);
    addBeveledSlab(poolSidewalk, 0, 22.0, 59.0, 29.0, 0.0, 0.16, 0.09, colLimestone, colStone, 0.0);

    // Central camellon median (0.16m raised curb) along Av. Lopez Mateos Sur
    addBeveledSlab(poolSidewalk, 0, 0.0, 48.0, 2.6, 0.0, 0.16, 0.08, colStoneLight, colStone, 0.0);
    // Low planter soil bed inside camellon
    poolSidewalk.get(64).addBox(0, 0.168, 0.0, 45.6, 0.018, 1.75, shadeColor(colParota, 0.65), { groundY: 0.16 });

    // Concrete sidewalk joint grid tiles (north & south pedestrian aprons)
    const mbSW = poolSidewalk.get(1600);
    for (let x = -28.0; x <= 28.0; x += 2.8) {
      mbSW.addBox(x, 0.163, 34.2, 2.68, 0.008, 4.0, (Math.round(x) % 2 === 0 ? colLimestone : colIvory), { groundY: 0.16 });
      mbSW.addBox(x, 0.163, 9.6, 2.68, 0.008, 3.6, (Math.round(x) % 2 === 0 ? colIvory : colLimestone), { groundY: 0.16 });
      mbSW.addBox(x, 0.163, -9.6, 2.68, 0.008, 3.6, (Math.round(x) % 2 === 0 ? colLimestone : colIvory), { groundY: 0.16 });
      mbSW.addBox(x, 0.163, -35.2, 2.68, 0.008, 3.8, (Math.round(x) % 2 === 0 ? colIvory : colLimestone), { groundY: 0.16 });
    }

    // Pedestrian plaza runner leading straight into entrance_main at +Z
    for (let z = 32.2; z <= 36.2; z += 0.8) {
      mbSW.addBox(0, 0.166, z, 5.2, 0.012, 0.68, colCantera, { groundY: 0.16 });
    }

    // Zebra crosswalk stripes on central boulevard & +Z main avenue
    const mbM = poolMark.get(1024);
    for (const cx of [-26.5, 26.5]) {
      for (let z = -6.6; z <= 6.6; z += 1.2) {
        if (Math.abs(z) < 1.5) continue;
        mbM.addBox(cx, 0.029, z, 2.8, 0.008, 0.55, colIvory, { groundY: 0.0 });
      }
    }
    for (let x = -3.6; x <= 3.6; x += 1.2) {
      mbM.addBox(x, 0.028, 40.5, 0.55, 0.008, 3.8, colIvory, { groundY: 0.0 });
    }
    // Dashed warm amber lane dividers
    for (let x = -22.0; x <= 22.0; x += 5.5) {
      mbM.addBox(x, 0.028, -4.4, 2.4, 0.008, 0.16, colTactileYellow, { groundY: 0.0 });
      mbM.addBox(x, 0.028, 4.4, 2.4, 0.008, 0.16, colTactileYellow, { groundY: 0.0 });
      mbM.addBox(x, 0.028, 41.2, 2.4, 0.008, 0.16, colTactileYellow, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA corner ramps with yellow domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "c163_ada_ramps");
    const poolTactile = createPrimPool(grp, matFacade, "c163_tactile_domes");

    const corners = [
      // [cx, cz, dirX, dirZ]
      [-28.4, 35.4, -1, 1],
      [28.4, 35.4, 1, 1],
      [-28.4, 8.6, -1, -1],
      [28.4, 8.6, 1, -1],
      [-28.4, -8.6, -1, 1],
      [28.4, -8.6, 1, 1],
      [-28.4, -36.4, -1, -1],
      [28.4, -36.4, 1, -1],
      // Entrance_main curb ramp at +Z crosswalk
      [0.0, 35.8, 0, 1],
    ];

    for (const [cx, cz, dx, dz] of corners) {
      const rw = dx === 0 ? 3.2 : 1.9;
      const rd = 1.65;
      // Sloped concrete ramp surface
      addParametricPatch(
        poolRamp,
        6,
        6,
        (u, v) => {
          const lx = (u - 0.5) * rw;
          const lz = (v - 0.5) * rd;
          const y = dz === 1 ? 0.165 - v * 0.14 : 0.025 + v * 0.14;
          return [cx + lx, y, cz + lz];
        },
        () => colStoneLight,
        { groundY: 0.0, uvScaleU: 2, uvScaleV: 2 }
      );
      // Side flare curbs
      const mbR = poolRamp.get(128);
      mbR.addBox(cx - rw * 0.5 - 0.14, 0.09, cz, 0.28, 0.14, rd, colStone, { groundY: 0.0 });
      mbR.addBox(cx + rw * 0.5 + 0.14, 0.09, cz, 0.28, 0.14, rd, colStone, { groundY: 0.0 });

      // Yellow tactile warning pad + truncated dome bumps
      const padZ = dz === 1 ? cz + rd * 0.22 : cz - rd * 0.22;
      const mbT = poolTactile.get(2048);
      mbT.addBox(cx, 0.085, padZ, rw - 0.12, 0.035, 0.58, colTactileYellow, { groundY: 0.0 });
      const cols = dx === 0 ? 11 : 7;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < 3; j++) {
          const tx = cx - (rw - 0.34) * 0.5 + (i / (cols - 1)) * (rw - 0.34);
          const tz = padZ - 0.18 + j * 0.18;
          const ty = dz === 1 ? 0.105 - j * 0.015 : 0.075 + j * 0.015;
          mbT.addCylinder(tx, ty, tz, 0.024, 0.014, 0.018, 6, shadeColor(colTactileYellow, 1.05), { groundY: 0.0, capBottom: false });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 recessed commercial cochera aprons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "c163_driveway_aprons");
    const poolIron = createPrimPool(grp, matMetal, "c163_driveway_drains");

    const aprons = [
      { cx: -18.5, cz: 34.4, w: 5.2, d: 3.8, dz: 1 },
      { cx: 18.5, cz: 34.4, w: 5.2, d: 3.8, dz: 1 },
      { cx: -18.5, cz: -35.4, w: 5.2, d: 3.8, dz: -1 },
      { cx: 18.5, cz: -35.4, w: 5.2, d: 3.8, dz: -1 },
    ];

    for (const a of aprons) {
      // Recessed sloped concrete apron
      addParametricPatch(
        poolApron,
        10,
        8,
        (u, v) => {
          const x = a.cx - a.w * 0.5 + u * a.w;
          const z = a.cz - a.d * 0.5 + v * a.d;
          const slope = a.dz === 1 ? 0.162 - v * 0.135 : 0.027 + v * 0.135;
          return [x, slope, z];
        },
        (u) => ((Math.floor(u * 10) % 2 === 0) ? colStone : colStoneLight),
        { groundY: 0.0, uvScaleU: 5, uvScaleV: 4 }
      );

      // Flared curb wings
      const mbA = poolApron.get(256);
      mbA.addBox(a.cx - a.w * 0.5 - 0.32, 0.085, a.cz, 0.64, 0.15, a.d, colLimestone, { groundY: 0.0 });
      mbA.addBox(a.cx + a.w * 0.5 + 0.32, 0.085, a.cz, 0.64, 0.15, a.d, colLimestone, { groundY: 0.0 });

      // Cast-iron trench drain grate at the street edge
      const drainZ = a.cz + a.dz * (a.d * 0.42);
      const mbI = poolIron.get(512);
      mbI.addBox(a.cx, 0.032, drainZ, a.w - 0.1, 0.024, 0.28, colIronDark, { groundY: 0.0 });
      for (let i = 0; i < 12; i++) {
        const sx = a.cx - a.w * 0.45 + (i / 11) * (a.w * 0.9);
        mbI.addBox(sx, 0.048, drainZ, 0.04, 0.012, 0.24, colBronze, { groundY: 0.0 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (18 pits strictly off-asphalt)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matConcrete, "c163_tree_pits");
    const poolGrate = createPrimPool(grp, matMetal, "c163_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c163_jacaranda_primavera_trees");

    // All pits strictly inside 0.16m raised banquetas or camellon median (never on asphalt, clear of entrance_main X in [-3.5, 3.5] at +Z)
    const treePits = [
      // South +Z frontage sidewalk (clear of entrance_main & driveway aprons)
      [-12.2, 34.2, "primavera"],
      [-6.8, 34.2, "jacaranda"],
      [6.8, 34.2, "jacaranda"],
      [12.2, 34.2, "primavera"],
      // South central avenue sidewalk
      [-23.5, 9.6, "laurel"],
      [-14.0, 9.6, "primavera"],
      [-4.8, 9.6, "jacaranda"],
      [4.8, 9.6, "primavera"],
      [14.0, 9.6, "jacaranda"],
      [23.5, 9.6, "laurel"],
      // North central avenue sidewalk
      [-22.0, -9.6, "jacaranda"],
      [-10.5, -9.6, "primavera"],
      [0.0, -9.6, "laurel"],
      [10.5, -9.6, "primavera"],
      [22.0, -9.6, "jacaranda"],
      // Central camellon median
      [-16.5, 0.0, "primavera"],
      [0.0, 0.0, "jacaranda"],
      [16.5, 0.0, "primavera"],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz, species] = treePits[i];
      const isCamellon = Math.abs(tz) < 0.5;
      const rOuter = isCamellon ? 0.92 : 1.05;
      const rInner = isCamellon ? 0.68 : 0.78;
      poolWell.get(512).addRing(tx, 0.16, tz, rInner, rOuter, 0.22, 16, colCantera, { groundY: 0.16 });
      poolGrate.get(512).addRing(tx, 0.168, tz, 0.28, rInner - 0.02, 0.022, 16, colBronze, { groundY: 0.16 });

      const canopyCol =
        species === "primavera"
          ? colPrimavera
          : species === "jacaranda"
            ? colJacarandaWarm
            : colFoliage;

      poolTrees.get(4500).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        isCamellon ? 0.72 : 0.88,
        (isCamellon ? 7.6 : 8.2) + (i % 3) * 0.75,
        colParota,
        canopyCol,
        {
          seed: 1630 + i * 53,
          trunkSegs: 7,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped (3 stepped 2-to-5 story buildings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacade, "c163_north_walls");
    const poolFrame = createPrimPool(grp, matMetal, "c163_north_frames_iron");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c163_north_glass");
    const poolWood = createPrimPool(grp, matTerracotta, "c163_north_awnings");

    const northBuildings = [
      { cx: -17.0, cz: -22.2, w: 16.0, d: 20.5, floors: 3, wallCol: colLimestone, accentCol: colPlazaGold, trimCol: colCantera },
      { cx: 0.0, cz: -21.8, w: 17.6, d: 21.0, floors: 5, wallCol: colIvory, accentCol: colTerracotta, trimCol: colStoneLight },
      { cx: 17.0, cz: -22.4, w: 16.0, d: 20.0, floors: 4, wallCol: colStoneLight, accentCol: colJade, trimCol: colLimestone },
    ];

    const floorH = 3.25;
    for (const b of northBuildings) {
      const h = b.floors * floorH;
      const mbW = poolWall.get(1024);
      const zFront = b.cz + b.d * 0.5;
      const zBack = b.cz - b.d * 0.5;
      const xLeft = b.cx - b.w * 0.5;
      const xRight = b.cx + b.w * 0.5;

      // Stepped main volume
      mbW.addBox(b.cx, 0.16 + h * 0.5, b.cz, b.w, h, b.d, b.wallCol, { groundY: 0.16 });
      // Ground-floor stone plinth
      mbW.addBox(b.cx, 0.16 + 0.55, b.cz, b.w + 0.24, 1.1, b.d + 0.24, colStone, { groundY: 0.16 });

      // Cornice moldings at every other floor and top
      for (let f = 1; f <= b.floors; f++) {
        const fy = 0.16 + f * floorH;
        const proj = f === b.floors ? 0.42 : 0.24;
        poolWall.get(512).addCorniceProfile(xLeft, fy, zFront + 0.02, b.w, proj, null, b.trimCol, { groundY: 0.16 });
        poolWall.get(512).addCorniceProfile(xLeft, fy, zBack - 0.02, b.w, -proj, null, b.trimCol, { groundY: 0.16 });
      }

      // Ground-floor commercial arcade along Av. Lopez Mateos Sur (+Z face of north block)
      const bayCount = Math.floor(b.w / 3.8);
      const bayW = b.w / bayCount;
      poolWall.get(1200).addArcadeRow(xLeft, 0.16, zFront + 0.45, bayCount, bayW, 3.6, 1.1, 0.52, b.trimCol, { groundY: 0.16 });
      // Storefront glass & warm awnings
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = xLeft + (bi + 0.5) * bayW;
        poolGlass.get(64).addBox(bx, 0.16 + 1.55, zFront + 0.04, bayW - 0.85, 2.7, 0.06, colAmber, { groundY: 0.16 });
        poolWood.get(128).addBox(bx, 0.16 + 3.05, zFront + 0.85, bayW - 0.35, 0.12, 1.35, b.accentCol, { groundY: 0.16 });
      }

      // Upper-story recessed windows & wrought-iron balconies (+Z and -Z faces)
      for (let f = 1; f < b.floors; f++) {
        const wy = 0.16 + f * floorH + 0.72;
        const winH = 1.85;
        for (let bi = 0; bi < bayCount; bi++) {
          const bx = xLeft + (bi + 0.5) * bayW;
          addWindowBayZ(poolWall, poolFrame, poolGlass, bx, wy, zFront, bayW, winH, 1, colIronDark, colAmber, b.trimCol);
          addWindowBayZ(poolWall, poolFrame, poolGlass, bx, wy, zBack, bayW, winH, -1, colIronDark, colCharcoal, b.trimCol);
          if (f >= 1 && (bi % 2 === 0 || f === 2)) {
            addWroughtBalcony(poolFrame, poolWall, bx, 0.16 + f * floorH + 0.08, zFront, bayW * 0.72, 0.82, 1, colIronDark, b.trimCol);
          }
        }
      }

      // Side facade windows (-X and +X on outer ends)
      const sideBays = 4;
      const sideBayD = (b.d - 2.4) / sideBays;
      for (let f = 1; f < b.floors; f++) {
        const wy = 0.16 + f * floorH + 0.72;
        for (let si = 0; si < sideBays; si++) {
          const sz = zBack + 1.2 + (si + 0.5) * sideBayD;
          if (b.cx < 0) {
            addWindowBayX(poolWall, poolFrame, poolGlass, xLeft, wy, sz, sideBayD, 1.8, -1, colIronDark, colCharcoal, b.trimCol);
          } else if (b.cx > 0) {
            addWindowBayX(poolWall, poolFrame, poolGlass, xRight, wy, sz, sideBayD, 1.8, 1, colIronDark, colCharcoal, b.trimCol);
          }
        }
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (with true split around entrance_main at +Z)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacade, "c163_south_walls");
    const poolFrame = createPrimPool(grp, matMetal, "c163_south_frames_iron");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c163_south_glass");
    const poolWood = createPrimPool(grp, matTerracotta, "c163_south_awnings");

    const floorH = 3.25;
    const southWings = [
      { cx: -17.0, cz: 21.75, w: 16.0, d: 20.5, floors: 4, wallCol: colIvory, accentCol: colTerracotta, trimCol: colCantera },
      { cx: 17.0, cz: 21.75, w: 16.0, d: 20.5, floors: 3, wallCol: colLimestone, accentCol: colPlazaGold, trimCol: colStoneLight },
    ];

    // Left and right stepped wings (solid bodies cleanly clear of center X in [-8.8, +8.8])
    for (const b of southWings) {
      const h = b.floors * floorH;
      const mbW = poolWall.get(1024);
      const zFront = b.cz + b.d * 0.5;
      const zBack = b.cz - b.d * 0.5;
      const xLeft = b.cx - b.w * 0.5;
      const xRight = b.cx + b.w * 0.5;

      mbW.addBox(b.cx, 0.16 + h * 0.5, b.cz, b.w, h, b.d, b.wallCol, { groundY: 0.16 });
      mbW.addBox(b.cx, 0.16 + 0.55, b.cz, b.w + 0.24, 1.1, b.d + 0.24, colStone, { groundY: 0.16 });

      for (let f = 1; f <= b.floors; f++) {
        const fy = 0.16 + f * floorH;
        const proj = f === b.floors ? 0.42 : 0.24;
        poolWall.get(512).addCorniceProfile(xLeft, fy, zFront + 0.02, b.w, proj, null, b.trimCol, { groundY: 0.16 });
        poolWall.get(512).addCorniceProfile(xLeft, fy, zBack - 0.02, b.w, -proj, null, b.trimCol, { groundY: 0.16 });
      }

      const bayCount = 4;
      const bayW = b.w / bayCount;
      // Ground-floor commercial arcade facing +Z street apron
      poolWall.get(1200).addArcadeRow(xLeft, 0.16, zFront + 0.45, bayCount, bayW, 3.6, 1.1, 0.52, b.trimCol, { groundY: 0.16 });
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = xLeft + (bi + 0.5) * bayW;
        poolGlass.get(64).addBox(bx, 0.16 + 1.55, zFront + 0.04, bayW - 0.85, 2.7, 0.06, colAmber, { groundY: 0.16 });
        poolWood.get(128).addBox(bx, 0.16 + 3.05, zFront + 0.85, bayW - 0.35, 0.12, 1.35, b.accentCol, { groundY: 0.16 });
      }

      for (let f = 1; f < b.floors; f++) {
        const wy = 0.16 + f * floorH + 0.72;
        for (let bi = 0; bi < bayCount; bi++) {
          const bx = xLeft + (bi + 0.5) * bayW;
          addWindowBayZ(poolWall, poolFrame, poolGlass, bx, wy, zFront, bayW, 1.85, 1, colIronDark, colAmber, b.trimCol);
          addWindowBayZ(poolWall, poolFrame, poolGlass, bx, wy, zBack, bayW, 1.85, -1, colIronDark, colCharcoal, b.trimCol);
          if (bi % 2 === 0 || f === 2) {
            addWroughtBalcony(poolFrame, poolWall, bx, 0.16 + f * floorH + 0.08, zFront, bayW * 0.72, 0.82, 1, colIronDark, b.trimCol);
          }
        }
      }

      const sideBays = 4;
      const sideBayD = (b.d - 2.4) / sideBays;
      for (let f = 1; f < b.floors; f++) {
        const wy = 0.16 + f * floorH + 0.72;
        for (let si = 0; si < sideBays; si++) {
          const sz = zBack + 1.2 + (si + 0.5) * sideBayD;
          if (b.cx < 0) {
            addWindowBayX(poolWall, poolFrame, poolGlass, xLeft, wy, sz, sideBayD, 1.8, -1, colIronDark, colCharcoal, b.trimCol);
          } else {
            addWindowBayX(poolWall, poolFrame, poolGlass, xRight, wy, sz, sideBayD, 1.8, 1, colIronDark, colCharcoal, b.trimCol);
          }
        }
      }
    }

    // Center 5-story Plaza del Sol Anchor Block (X: -8.8..+8.8, Z: +11.5..+32.0, H = 16.25m)
    // CRITICAL: Hollow walkable cutout at ground level X in [-2.2, +2.2], Y in [0.16, 4.46], Z in [+25.6, +32.0]!
    {
      const cx = 0.0;
      const w = 17.6;
      const d = 20.5;
      const floors = 5;
      const h = floors * floorH;
      const zFront = 32.0;
      const zBack = 11.5;
      const openHalfW = 2.2;
      const openTopY = 4.46; // 4.30m clear height above 0.16m banqueta
      const vestBackZ = 25.6; // 6.40m hollow depth!

      const mbW = poolWall.get(2048);

      // Rear solid mass behind vestibule (Z: +11.5..+25.6)
      mbW.addBox(cx, 0.16 + h * 0.5, (zBack + vestBackZ) * 0.5, w, h, vestBackZ - zBack, colStoneLight, { groundY: 0.16 });
      // Ground-floor left pier flanking vestibule (X: -8.8..-2.2, Z: +25.6..+32.0)
      mbW.addBox(-5.5, 0.16 + (openTopY - 0.16) * 0.5, (vestBackZ + zFront) * 0.5, 6.6, openTopY - 0.16, zFront - vestBackZ, colStoneLight, { groundY: 0.16 });
      // Ground-floor right pier flanking vestibule (X: +2.2..+8.8, Z: +25.6..+32.0)
      mbW.addBox(5.5, 0.16 + (openTopY - 0.16) * 0.5, (vestBackZ + zFront) * 0.5, 6.6, openTopY - 0.16, zFront - vestBackZ, colStoneLight, { groundY: 0.16 });
      // Upper front block cleanly ABOVE the entrance_main opening (Y: 4.46..16.41, Z: +25.6..+32.0)
      const upperH = (0.16 + h) - openTopY;
      mbW.addBox(cx, openTopY + upperH * 0.5, (vestBackZ + zFront) * 0.5, w, upperH, zFront - vestBackZ, colStoneLight, { groundY: 0.16 });

      // Upper cornice profiles (never crossing ground-level entrance opening)
      for (let f = 2; f <= floors; f++) {
        const fy = 0.16 + f * floorH;
        const proj = f === floors ? 0.46 : 0.25;
        poolWall.get(512).addCorniceProfile(-8.8, fy, zFront + 0.02, w, proj, null, colCantera, { groundY: 0.16 });
        poolWall.get(512).addCorniceProfile(-8.8, fy, zBack - 0.02, w, -proj, null, colCantera, { groundY: 0.16 });
      }
      // Split ground-level storefront cornices strictly left and right of X in [-2.4, +2.4]
      poolWall.get(256).addCorniceProfile(-8.8, openTopY, zFront + 0.02, 6.4, 0.28, null, colCantera, { groundY: 0.16 });
      poolWall.get(256).addCorniceProfile(2.4, openTopY, zFront + 0.02, 6.4, 0.28, null, colCantera, { groundY: 0.16 });

      // Left & right storefront windows on ground floor (clear of entrance_main)
      for (const sx of [-5.5, 5.5]) {
        poolGlass.get(64).addBox(sx, 0.16 + 1.8, zFront + 0.05, 4.4, 2.8, 0.06, colAmber, { groundY: 0.16 });
        poolFrame.get(256).addBox(sx, 0.16 + 3.22, zFront + 0.06, 4.55, 0.12, 0.14, colIronDark, { groundY: 0.16 });
        poolWood.get(128).addBox(sx, 0.16 + 3.55, zFront + 0.85, 5.2, 0.14, 1.4, colPlazaGold, { groundY: 0.16 });
      }

      // Upper-story windows & wrought-iron balconies on center anchor
      const bayXs = [-6.6, -2.2, 2.2, 6.6];
      for (let f = 1; f < floors; f++) {
        const wy = f === 1 ? openTopY + 0.52 : 0.16 + f * floorH + 0.72;
        const winH = f === 1 ? 1.55 : 1.85;
        for (const bx of bayXs) {
          addWindowBayZ(poolWall, poolFrame, poolGlass, bx, wy, zFront, 3.8, winH, 1, colIronDark, colAmber, colCantera);
          addWindowBayZ(poolWall, poolFrame, poolGlass, bx, wy, zBack, 3.8, winH, -1, colIronDark, colCharcoal, colCantera);
          if (f >= 2 && Math.abs(bx) < 4.0) {
            addWroughtBalcony(poolFrame, poolWall, bx, 0.16 + f * floorH + 0.08, zFront, 3.1, 0.85, 1, colIronDark, colCantera);
          }
        }
      }
      // Subtle warm vertical terracotta pilaster fins framing center tower
      for (const fx of [-8.4, -2.55, 2.55, 8.4]) {
        poolWood.get(128).addBox(fx, openTopY + upperH * 0.5, zFront + 0.18, 0.36, upperH, 0.34, colTerracotta, { groundY: 0.16 });
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z at localX=0, localZ=+32.0)
  //    Width: 4.2m (>= 2.8m), Height: 4.2m (>= 3.4m), Hollow Depth: 6.0m (>= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "c163_entrance_stone");
    const poolBronze = createPrimPool(grp, matMetal, "c163_entrance_bronze");
    const poolWood = createPrimPool(grp, matTerracotta, "c163_entrance_parota");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c163_entrance_glass");
    const poolOled = createPrimPool(grp, matWarmOled, "c163_entrance_oled");

    const mbS = poolStone.get(1024);
    const mbB = poolBronze.get(512);
    const mbW = poolWood.get(512);
    const mbG = poolGlass.get(256);
    const mbO = poolOled.get(256);

    const zFront = 32.0;
    const zBack = 25.8; // 6.2m deep hollow walkable vestibule!
    const halfW = 2.1; // 4.2m clear walkable opening!
    const clearTopY = 4.36; // 4.2m clear height above Y=0.16!

    // Walkable travertine floor slab inside vestibule (Y=0.16..0.18)
    mbS.addBox(0, 0.17, (zFront + zBack) * 0.5, 4.6, 0.02, zFront - zBack + 0.4, colIvory, { groundY: 0.16 });
    // Recessed brass threshold strip at facade line
    mbB.addBox(0, 0.182, zFront, 4.2, 0.008, 0.18, colBronze, { groundY: 0.16 });

    // Coffered vestibule ceiling (Y = 4.36..4.52)
    mbW.addBox(0, clearTopY + 0.08, (zFront + zBack) * 0.5, 4.5, 0.16, zFront - zBack, colParota, { groundY: 0.16 });
    for (let z = 26.8; z <= 31.2; z += 1.45) {
      mbO.addBox(0, clearTopY - 0.01, z, 2.8, 0.04, 0.12, colAmber, { groundY: 0.16 });
    }

    // Interior vestibule left/right wall panels & pilasters (strictly outside X in [-2.1, +2.1])
    for (const side of [-1, 1]) {
      const wx = side * (halfW + 0.08);
      mbS.addBox(wx, 0.16 + 2.1, (zFront + zBack) * 0.5, 0.16, 4.2, zFront - zBack, colLimestone, { groundY: 0.16 });
      for (const pz of [27.0, 29.0, 31.0]) {
        mbB.addBox(side * (halfW + 0.01), 0.16 + 2.1, pz, 0.08, 4.2, 0.18, colBronze, { groundY: 0.16 });
      }
      // Sculpted outer cantera jambs framing entrance_main
      mbS.addBox(side * (halfW + 0.34), 0.16 + 2.15, zFront + 0.22, 0.56, 4.3, 0.52, colCantera, { groundY: 0.16 });
      // Decorative flanking stone planters strictly clear of opening (X = ±3.15)
      mbS.addBox(side * 3.15, 0.16 + 0.32, zFront + 0.95, 0.86, 0.64, 0.86, colCantera, { groundY: 0.16 });
      mbW.addCylinder(side * 3.15, 0.80, zFront + 0.95, 0.26, 0.34, 0.95, 8, colJade, { groundY: 0.16 });
    }

    // Rear vestibule double glass doors at Z = +25.8 (far behind facade at Z=+32.0!)
    mbG.addBox(0, 0.16 + 1.55, zBack + 0.04, 3.8, 3.1, 0.08, colAmber, { groundY: 0.16 });
    mbB.addBox(0, 0.16 + 1.55, zBack + 0.08, 0.10, 3.1, 0.12, colBronze, { groundY: 0.16 });
    mbB.addBox(-0.25, 0.16 + 1.15, zBack + 0.16, 0.04, 0.72, 0.06, colBronze, { groundY: 0.16 });
    mbB.addBox(0.25, 0.16 + 1.15, zBack + 0.16, 0.04, 0.72, 0.06, colBronze, { groundY: 0.16 });

    // Sculpted lintel header & cantilevered marquee canopy above Y = 4.36 (Z: +32.0..+34.8)
    mbS.addBox(0, clearTopY + 0.28, zFront + 0.22, 5.4, 0.56, 0.56, colCantera, { groundY: 0.16 });
    mbB.addBox(0, clearTopY + 0.16, zFront + 1.45, 5.9, 0.22, 2.75, colIronDark, { groundY: 0.16 });
    mbW.addBox(0, clearTopY + 0.30, zFront + 1.45, 5.7, 0.08, 2.55, colPlazaGold, { groundY: 0.16 });
    // Warm amber OLED soffit glow strips beneath marquee
    mbO.addBox(0, clearTopY + 0.04, zFront + 1.1, 4.6, 0.04, 0.14, colAmber, { groundY: 0.16 });
    mbO.addBox(0, clearTopY + 0.04, zFront + 2.1, 4.6, 0.04, 0.14, colAmber, { groundY: 0.16 });
    // Tension tie rods supporting marquee from upper wall
    for (const side of [-1, 1]) {
      mbB.addTube(
        [[side * 2.55, clearTopY + 1.55, zFront + 0.06], [side * 2.55, clearTopY + 0.24, zFront + 2.45]],
        0.032,
        6,
        colBronze,
        { groundY: 0.16 }
      );
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (parapets, tile hoods, solar, HVAC, tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matConcrete, "c163_azotea_membranes");
    const poolTerra = createPrimPool(grp, matTerracotta, "c163_terracotta_parapets");
    const poolMetal = createPrimPool(grp, matMetal, "c163_hvac_solar_metal");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c163_skylights");

    const roofs = [
      // North block roofs
      { cx: -17.0, cz: -22.2, w: 16.0, d: 20.5, y: 0.16 + 3 * 3.25 },
      { cx: 0.0, cz: -21.8, w: 17.6, d: 21.0, y: 0.16 + 5 * 3.25 },
      { cx: 17.0, cz: -22.4, w: 16.0, d: 20.0, y: 0.16 + 4 * 3.25 },
      // South block roofs
      { cx: -17.0, cz: 21.75, w: 16.0, d: 20.5, y: 0.16 + 4 * 3.25 },
      { cx: 0.0, cz: 21.75, w: 17.6, d: 20.5, y: 0.16 + 5 * 3.25 },
      { cx: 17.0, cz: 21.75, w: 16.0, d: 20.5, y: 0.16 + 3 * 3.25 },
    ];

    for (let i = 0; i < roofs.length; i++) {
      const r = roofs[i];
      const mbR = poolRoof.get(512);
      const mbT = poolTerra.get(512);
      const mbM = poolMetal.get(512);
      const mbG = poolGlass.get(256);

      // White elastomeric roof membrane
      mbR.addBox(r.cx, r.y + 0.06, r.cz, r.w - 0.6, 0.12, r.d - 0.6, colIvory, { groundY: r.y });

      // Parapet perimeter walls + terracotta copings
      const pH = 0.88;
      const pT = 0.34;
      mbR.addBox(r.cx, r.y + pH * 0.5, r.cz + r.d * 0.5 - pT * 0.5, r.w, pH, pT, colLimestone, { groundY: r.y });
      mbR.addBox(r.cx, r.y + pH * 0.5, r.cz - r.d * 0.5 + pT * 0.5, r.w, pH, pT, colLimestone, { groundY: r.y });
      mbR.addBox(r.cx - r.w * 0.5 + pT * 0.5, r.y + pH * 0.5, r.cz, pT, pH, r.d - pT * 2, colLimestone, { groundY: r.y });
      mbR.addBox(r.cx + r.w * 0.5 - pT * 0.5, r.y + pH * 0.5, r.cz, pT, pH, r.d - pT * 2, colLimestone, { groundY: r.y });

      mbT.addBox(r.cx, r.y + pH + 0.06, r.cz + r.d * 0.5 - pT * 0.5, r.w + 0.12, 0.12, pT + 0.14, colTerracotta, { groundY: r.y });
      mbT.addBox(r.cx, r.y + pH + 0.06, r.cz - r.d * 0.5 + pT * 0.5, r.w + 0.12, 0.12, pT + 0.14, colTerracotta, { groundY: r.y });
      mbT.addBox(r.cx - r.w * 0.5 + pT * 0.5, r.y + pH + 0.06, r.cz, pT + 0.14, 0.12, r.d, colTerracotta, { groundY: r.y });
      mbT.addBox(r.cx + r.w * 0.5 - pT * 0.5, r.y + pH + 0.06, r.cz, pT + 0.14, 0.12, r.d, colTerracotta, { groundY: r.y });

      // Pitched terracotta decorative mansard accent band on lower roofs
      if (r.y < 14.5) {
        poolTerra.get(1200).addPitchedTileRoof(r.cx, r.y + 0.12, r.cz, r.w * 0.52, 1.35, r.d * 0.42, colTerracotta, { groundY: r.y });
      } else {
        // Pyramid warm glass skylight on taller roofs
        mbR.addBox(r.cx, r.y + 0.24, r.cz, 3.8, 0.34, 3.8, colCantera, { groundY: r.y });
        mbG.addLathe(r.cx, r.y + 0.41, r.cz, [[2.25, 0], [1.4, 0.52], [0.0, 0.96]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: r.y + 0.4,
        });
      }

      // Tilted solar water heater / PV array
      addParametricPatch(
        poolMetal,
        10,
        4,
        (u, v) => [r.cx - r.w * 0.30 + u * (r.w * 0.58), r.y + 0.28 + v * 0.58, r.cz - r.d * 0.28 + v * 2.6],
        (u) => (Math.floor(u * 10) % 2 === 0 ? colParota : colIronDark),
        { groundY: r.y, uvScaleU: 5, uvScaleV: 2 }
      );

      // Screened HVAC unit
      mbM.addBox(r.cx - r.w * 0.26, r.y + 0.52, r.cz + r.d * 0.22, 2.2, 0.92, 1.6, colStoneLight, { groundY: r.y });
      mbM.addRing(r.cx - r.w * 0.26, r.y + 0.98, r.cz + r.d * 0.22, 0.24, 0.48, 0.06, 12, colIronDark, { groundY: r.y + 0.95 });

      // Tinaco water tank on steel base
      mbM.addBox(r.cx + r.w * 0.28, r.y + 0.28, r.cz + r.d * 0.20, 1.2, 0.44, 1.2, colIronDark, { groundY: r.y });
      mbR.addLathe(
        r.cx + r.w * 0.28,
        r.y + 0.50,
        r.cz + r.d * 0.20,
        [[0.52, 0], [0.56, 0.38], [0.52, 0.72], [0.56, 0.96], [0.22, 1.22], [0.0, 1.28]],
        14,
        i % 2 === 0 ? colCharcoal : colTerraDark,
        { groundY: r.y + 0.48 }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (amber lamps, bollards, benches, totem sign, shelter)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "c163_lamp_poles_bollards");
    const poolOled = createPrimPool(grp, matWarmOled, "c163_warm_amber_luminaires");
    const poolSign = createPrimPool(grp, matFacade, "c163_signage_plaza_del_sol");
    const poolWood = createPrimPool(grp, matTerracotta, "c163_benches_wood");

    const addLamp = (lx, lz, doubleArm = false) => {
      const mbM = poolMetal.get(256);
      const mbO = poolOled.get(64);
      mbM.addCylinder(lx, 0.16, lz, 0.16, 0.11, 0.9, 10, colIronDark, { groundY: 0.16 });
      mbM.addCylinder(lx, 1.06, lz, 0.08, 0.055, 5.4, 8, colIronDark, { groundY: 0.16 });
      if (doubleArm) {
        for (const s of [-1, 1]) {
          mbM.addTube([[lx, 6.1, lz], [lx, 6.45, lz + s * 0.95], [lx, 6.28, lz + s * 1.45]], 0.04, 6, colBronze, { groundY: 0.16 });
          mbM.addBox(lx, 6.24, lz + s * 1.48, 0.34, 0.10, 0.56, colIronDark, { groundY: 0.16 });
          mbO.addBox(lx, 6.17, lz + s * 1.48, 0.28, 0.05, 0.48, colAmber, { groundY: 0.16 });
        }
      } else {
        mbM.addTube([[lx, 6.0, lz], [lx, 6.38, lz + 0.8], [lx, 6.22, lz + 1.15]], 0.038, 6, colBronze, { groundY: 0.16 });
        mbM.addBox(lx, 6.18, lz + 1.18, 0.32, 0.10, 0.52, colIronDark, { groundY: 0.16 });
        mbO.addBox(lx, 6.11, lz + 1.18, 0.26, 0.05, 0.44, colAmber, { groundY: 0.16 });
      }
    };

    // Double-arm lamps along central camellon median
    for (const lx of [-21.0, -8.5, 8.5, 21.0]) {
      addLamp(lx, 0.0, true);
    }
    // Single-arm lamps along +Z frontage sidewalk (clear of entrance_main)
    for (const lx of [-24.5, -10.0, 10.0, 24.5]) {
      addLamp(lx, 35.2, false);
    }

    // Cast bronze bollards along +Z frontage curb (strictly clear of entrance_main X in [-2.6, +2.6])
    const bollardXs = [-26.5, -22.5, -15.0, -11.5, -8.2, -4.8, -3.2, 3.2, 4.8, 8.2, 11.5, 15.0, 22.5, 26.5];
    for (const bx of bollardXs) {
      const mbM = poolMetal.get(128);
      mbM.addCylinder(bx, 0.16, 35.8, 0.095, 0.085, 0.84, 10, colIronDark, { groundY: 0.16 });
      mbM.addCylinder(bx, 1.00, 35.8, 0.09, 0.07, 0.08, 10, colBronze, { groundY: 0.16 });
      poolOled.get(64).addRing(bx, 0.86, 35.8, 0.075, 0.098, 0.05, 10, colAmber, { groundY: 0.16 });
    }

    // Urban benches on north & south sidewalks
    for (const [bx, bz] of [[-9.5, 33.4], [9.5, 33.4], [-18.5, 9.8], [18.5, 9.8], [-15.5, -9.8], [15.5, -9.8]]) {
      const mbM = poolMetal.get(128);
      const mbW = poolWood.get(128);
      mbM.addBox(bx - 0.85, 0.16 + 0.22, bz, 0.08, 0.44, 0.56, colIronDark, { groundY: 0.16 });
      mbM.addBox(bx + 0.85, 0.16 + 0.22, bz, 0.08, 0.44, 0.56, colIronDark, { groundY: 0.16 });
      mbW.addBox(bx, 0.16 + 0.46, bz, 2.0, 0.07, 0.58, colParota, { groundY: 0.16 });
      mbW.addBox(bx, 0.16 + 0.72, bz - 0.26, 2.0, 0.32, 0.06, colParota, { groundY: 0.16 });
    }

    // Plaza del Sol Corridor Totem Pylon Sign (at X = +11.2, Z = +34.6 — clear of entrance_main)
    {
      const mbS = poolSign.get(256);
      const mbM = poolMetal.get(256);
      const mbO = poolOled.get(128);
      mbM.addBox(11.2, 0.16 + 2.8, 34.6, 1.45, 5.6, 0.48, colIronDark, { groundY: 0.16 });
      mbS.addBox(11.2, 0.16 + 3.0, 34.6, 1.18, 4.7, 0.54, colLimestone, { groundY: 0.16 });
      mbO.addBox(11.2, 0.16 + 4.8, 34.6, 1.24, 0.55, 0.56, colOrange, { groundY: 0.16 });
      mbO.addBox(11.2, 0.16 + 3.6, 34.6, 1.22, 0.28, 0.56, colAmber, { groundY: 0.16 });
    }

    // Transit Shelter on South Boulevard Sidewalk (X = -8.5, Z = +9.4)
    {
      const mbM = poolMetal.get(256);
      const mbO = poolOled.get(128);
      const mbW = poolWood.get(128);
      mbM.addBox(-10.3, 0.16 + 1.35, 9.6, 0.12, 2.7, 0.12, colIronDark, { groundY: 0.16 });
      mbM.addBox(-6.7, 0.16 + 1.35, 9.6, 0.12, 2.7, 0.12, colIronDark, { groundY: 0.16 });
      mbM.addBox(-8.5, 0.16 + 2.72, 9.2, 4.1, 0.16, 1.85, colIronDark, { groundY: 0.16 });
      mbO.addBox(-8.5, 0.16 + 2.62, 9.2, 3.6, 0.05, 0.24, colAmber, { groundY: 0.16 });
      mbW.addBox(-8.5, 0.16 + 0.48, 9.5, 2.6, 0.08, 0.52, colParota, { groundY: 0.16 });
    }

    // Street-name blade sign on NE corner
    {
      const mbM = poolMetal.get(128);
      const mbS = poolSign.get(64);
      mbM.addCylinder(27.2, 0.16, 34.6, 0.05, 0.05, 3.1, 8, colIronDark, { groundY: 0.16 });
      mbS.addBox(27.6, 3.15, 34.6, 1.05, 0.26, 0.06, colJade, { groundY: 0.16 });
      mbS.addBox(27.2, 2.86, 34.2, 0.06, 0.26, 1.05, colPlazaGold, { groundY: 0.16 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Build ordered children list: all non-root requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!partNames.includes("entrance_main")) {
    partNames.push("entrance_main");
  }

  const orderedChildren = partNames.map((partName) => {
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
    parts: [rootName, ...partNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 32,
        widthM: 4.2,
        heightM: 4.2,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC163();
