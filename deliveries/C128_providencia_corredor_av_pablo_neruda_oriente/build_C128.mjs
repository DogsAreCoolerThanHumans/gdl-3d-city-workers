#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C128
 * Providencia Corredor Av Pablo Neruda Oriente (Guadalajara, Jalisco)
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
const SHARD_ID = "C128";
const BUILDER_NAME = "build_C128.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Pablo Neruda";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s && s.id === id);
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

function addTiledPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const pts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  const stride = nu + 1;
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = pts[iv * stride + iu];
      const pu0 = pts[iv * stride + iu0];
      const pu1 = pts[iv * stride + iu1];
      const pv0 = pts[iv0 * stride + iu];
      const pv1 = pts[iv1 * stride + iu];
      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const h = Math.max(0, p[1] - groundY);
      const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
      const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.94;
      const col = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shadeColor(col, clamp(fade * dir, 0.28, 1.06))
      );
    }
  }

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

/** Add a beveled concrete banqueta slab resting cleanly from Y=0 to Y=h (0.16m) */
function addBeveledBanqueta(poolConcrete, poolCurb, x0, x1, z0, z1, h, colTop, colCurb, bevel = 0.05) {
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const w = x1 - x0;
  const d = z1 - z0;
  if (w <= 0.2 || d <= 0.2) return;

  // Lower vertical curb core (Y: 0 -> h - bevel)
  const coreH = h - bevel;
  poolConcrete.get(40).addBox(cx, coreH * 0.5, cz, w, coreH, d, colCurb, { groundY: 0.0 });
  // Upper inset sidewalk deck (Y: coreH -> h)
  poolConcrete.get(40).addBox(cx, coreH + bevel * 0.5, cz, w - bevel * 2, bevel, d - bevel * 2, colTop, { groundY: 0.0 });

  // 4 sloped beveled curb chamfers
  const mb = poolCurb.get(48);
  const bx0 = x0, bx1 = x1, bz0 = z0, bz1 = z1;
  const tx0 = x0 + bevel, tx1 = x1 - bevel, tz0 = z0 + bevel, tz1 = z1 - bevel;
  // +Z chamfer
  mb.addFlatQuad([bx0, coreH, bz1], [bx1, coreH, bz1], [tx1, h, tz1], [tx0, h, tz1], colCurb, { groundY: 0.0 });
  // -Z chamfer
  mb.addFlatQuad([bx1, coreH, bz0], [bx0, coreH, bz0], [tx0, h, tz0], [tx1, h, tz0], colCurb, { groundY: 0.0 });
  // +X chamfer
  mb.addFlatQuad([bx1, coreH, bz1], [bx1, coreH, bz0], [tx1, h, tz0], [tx1, h, tz1], colCurb, { groundY: 0.0 });
  // -X chamfer
  mb.addFlatQuad([bx0, coreH, bz0], [bx0, coreH, bz1], [tx0, h, tz1], [tx0, h, tz0], colCurb, { groundY: 0.0 });

  // Expansion joint score strips on top deck every ~4m along X
  const joints = Math.max(1, Math.floor((w - 1.0) / 4.0));
  for (let i = 1; i < joints; i++) {
    const jx = x0 + (w * i) / joints;
    poolCurb.get(24).addBox(jx, h + 0.002, cz, 0.025, 0.004, d - bevel * 2.2, shadeColor(colCurb, 0.78), { skipBottom: true, groundY: 0.0 });
  }
}

/** Add a recessed window bay facing +Z or -Z with stone surround, glass, mullions, sill, and optional balcony */
function addRecessedWindow(pools, cx, yBottom, zFace, faceSign, w, h, depth, colors, hasBalcony = false) {
  const { wall, glass, iron, trim } = pools;
  const s = faceSign; // +1 for +Z outward face, -1 for -Z outward face
  const cy = yBottom + h * 0.5;
  const frameT = 0.14;

  // Recessed dark warm glass pane
  glass.get(24).addBox(cx, cy, zFace - s * (depth * 0.55), w - 0.12, h - 0.12, 0.05, colors.glass, { groundY: 0.16 });

  // Aluminum/dark bronze vertical & horizontal mullions
  iron.get(48).addBox(cx, cy, zFace - s * (depth * 0.42), 0.05, h - 0.14, 0.07, colors.ironDark, { groundY: 0.16 });
  iron.get(24).addBox(cx, yBottom + h * 0.58, zFace - s * (depth * 0.42), w - 0.14, 0.05, 0.07, colors.ironDark, { groundY: 0.16 });

  // Sculpted stone jambs, lintel, and projecting sill
  const mw = wall.get(160);
  mw.addBox(cx - w * 0.5 + frameT * 0.5, cy, zFace - s * (depth * 0.3), frameT, h, depth * 0.85, colors.trim, { groundY: 0.16 });
  mw.addBox(cx + w * 0.5 - frameT * 0.5, cy, zFace - s * (depth * 0.3), frameT, h, depth * 0.85, colors.trim, { groundY: 0.16 });
  mw.addBox(cx, yBottom + h - frameT * 0.5, zFace - s * (depth * 0.25), w + 0.14, frameT * 1.25, depth + 0.08, colors.trim, { groundY: 0.16 });
  // Projecting sill
  trim.get(24).addBox(cx, yBottom + 0.06, zFace + s * 0.08, w + 0.22, 0.11, depth + 0.26, shadeColor(colors.trim, 0.94), { groundY: 0.16 });

  if (hasBalcony) {
    const balD = 1.05;
    const balW = w + 0.55;
    const balZ = zFace + s * (balD * 0.5);
    const slabY = yBottom - 0.08;
    // Cantilevered concrete/stone balcony slab
    trim.get(48).addBox(cx, slabY, balZ, balW, 0.16, balD, colors.trim, { groundY: 0.16 });
    // Wrought-iron railings (posts + top/bottom bars + vertical balusters)
    const railH = 1.02;
    const railZ = zFace + s * (balD - 0.06);
    const mi = iron.get(384);
    // Top and bottom horizontal bars (front + 2 sides)
    mi.addBox(cx, yBottom + railH, railZ, balW - 0.08, 0.045, 0.055, colors.ironDark, { groundY: 0.16 });
    mi.addBox(cx, yBottom + 0.08, railZ, balW - 0.08, 0.035, 0.045, colors.ironDark, { groundY: 0.16 });
    for (const sideX of [-1, 1]) {
      const sx = cx + sideX * (balW * 0.5 - 0.05);
      mi.addBox(sx, yBottom + railH, balZ, 0.05, 0.045, balD - 0.06, colors.ironDark, { groundY: 0.16 });
      mi.addBox(sx, yBottom + 0.08, balZ, 0.04, 0.035, balD - 0.06, colors.ironDark, { groundY: 0.16 });
      mi.addBox(sx, yBottom + railH * 0.5, railZ, 0.055, railH, 0.055, colors.ironDark, { groundY: 0.16 });
    }
    const nBal = Math.max(5, Math.floor((balW - 0.2) / 0.22));
    for (let i = 0; i <= nBal; i++) {
      const bx = cx - (balW * 0.5 - 0.12) + ((balW - 0.24) * i) / nBal;
      mi.addBox(bx, yBottom + railH * 0.54, railZ, 0.025, railH - 0.12, 0.025, colors.ironDark, { groundY: 0.16 });
    }
    // Side balusters
    for (const sideX of [-1, 1]) {
      const sx = cx + sideX * (balW * 0.5 - 0.05);
      for (let j = 1; j <= 3; j++) {
        const bz = zFace + s * ((balD - 0.12) * j) / 4;
        mi.addBox(sx, yBottom + railH * 0.54, bz, 0.025, railH - 0.12, 0.025, colors.ironDark, { groundY: 0.16 });
      }
    }
  }
}

/** Add a rooftop mechanical unit / solar water heater / tinaco / skylight */
function addAzoteaFixtures(pools, x0, x1, z0, z1, roofY, seed, colors) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const pH = 0.92;
  const pT = 0.26;

  // Perimeter parapet walls + coping cap
  const mp = pools.parapet.get(200);
  mp.addBox(cx, roofY + pH * 0.5, z1 - pT * 0.5, w, pH, pT, colors.parapet, { groundY: roofY });
  mp.addBox(cx, roofY + pH * 0.5, z0 + pT * 0.5, w, pH, pT, colors.parapet, { groundY: roofY });
  mp.addBox(x0 + pT * 0.5, roofY + pH * 0.5, cz, pT, pH, d - pT * 2, colors.parapet, { groundY: roofY });
  mp.addBox(x1 - pT * 0.5, roofY + pH * 0.5, cz, pT, pH, d - pT * 2, colors.parapet, { groundY: roofY });

  // Terracotta coping lip along parapet top
  const mt = pools.terra.get(160);
  mt.addBox(cx, roofY + pH + 0.06, z1 - pT * 0.5, w + 0.14, 0.12, pT + 0.14, colors.terra, { groundY: roofY });
  mt.addBox(cx, roofY + pH + 0.06, z0 + pT * 0.5, w + 0.14, 0.12, pT + 0.14, colors.terra, { groundY: roofY });
  mt.addBox(x0 + pT * 0.5, roofY + pH + 0.06, cz, pT + 0.14, 0.12, d - pT * 2, colors.terra, { groundY: roofY });
  mt.addBox(x1 - pT * 0.5, roofY + pH + 0.06, cz, pT + 0.14, 0.12, d - pT * 2, colors.terra, { groundY: roofY });

  // Terracotta/elastomeric waterproof deck inset
  const isTerra = seed % 2 === 0;
  pools.deck.get(24).addBox(cx, roofY + 0.05, cz, w - pT * 2, 0.10, d - pT * 2, isTerra ? shadeColor(colors.terra, 0.88) : colors.whiteRoof, { groundY: roofY });

  // Low-slope terracotta pitched accent pergola / awning over front zone on select roofs
  if (seed % 3 === 0 && w >= 8.0 && d >= 10.0) {
    pools.terra.get(800).addPitchedTileRoof(cx, roofY + 0.1, z1 - 3.2, Math.min(w - 2.2, 8.6), 0.72, 4.2, colors.terra, {
      overhang: 0.25,
      tilePitch: 0.52,
      maxCourses: 12,
      ridgeAlong: "x",
      gableWalls: false,
      groundY: roofY,
    });
  }

  // Skylight with warm glass and raised stone curb
  if (w >= 6.0 && d >= 6.0) {
    const skX = cx + ((seed % 2 === 0) ? -1.4 : 1.4);
    const skZ = cz - 0.8;
    const skW = Math.min(3.4, w * 0.34);
    const skD = Math.min(2.8, d * 0.28);
    pools.parapet.get(40).addBox(skX, roofY + 0.28, skZ, skW + 0.3, 0.38, skD + 0.3, colors.whiteRoof, { groundY: roofY });
    pools.glass.get(24).addBox(skX, roofY + 0.49, skZ, skW, 0.07, skD, colors.glass, { groundY: roofY });
    pools.iron.get(64).addBox(skX, roofY + 0.53, skZ, 0.06, 0.05, skD, colors.ironDark, { groundY: roofY });
    pools.iron.get(64).addBox(skX, roofY + 0.53, skZ, skW, 0.05, 0.06, colors.ironDark, { groundY: roofY });
  }

  // Solar water heater bank (tilted warm-amber metallic collector tubes on steel frame)
  const shX = x0 + 2.4;
  const shZ = z0 + 2.6;
  if (w >= 7.0 && d >= 7.0) {
    const mi = pools.iron.get(160);
    mi.addBox(shX, roofY + 0.45, shZ - 0.5, 0.08, 0.72, 0.08, colors.ironDark, { groundY: roofY });
    mi.addBox(shX + 1.8, roofY + 0.45, shZ - 0.5, 0.08, 0.72, 0.08, colors.ironDark, { groundY: roofY });
    mi.addBox(shX, roofY + 0.28, shZ + 0.65, 0.08, 0.38, 0.08, colors.ironDark, { groundY: roofY });
    mi.addBox(shX + 1.8, roofY + 0.28, shZ + 0.65, 0.08, 0.38, 0.08, colors.ironDark, { groundY: roofY });
    // Insulated water cylinder tank
    mi.addCylinder(shX - 0.1, roofY + 0.86, shZ - 0.5, 0.24, 0.24, 2.0, 10, colors.whiteRoof, { groundY: roofY });
    // Tilted collector slab
    const shMb = pools.iron.get(40);
    shMb.addFlatQuad(
      [shX - 0.05, roofY + 0.38, shZ + 0.72],
      [shX + 1.85, roofY + 0.38, shZ + 0.72],
      [shX + 1.85, roofY + 0.82, shZ - 0.42],
      [shX - 0.05, roofY + 0.82, shZ - 0.42],
      colors.solarPanel,
      { groundY: roofY }
    );
  }

  // Screened HVAC unit enclosure (louvered metal screen + condenser fan drum)
  const hvacX = x1 - 2.4;
  const hvacZ = z0 + 2.8;
  if (w >= 7.5 && d >= 7.0) {
    const mh = pools.iron.get(220);
    mh.addBox(hvacX, roofY + 0.52, hvacZ, 1.55, 0.86, 1.15, colors.hvacBody, { groundY: roofY });
    mh.addCylinder(hvacX, roofY + 0.96, hvacZ, 0.42, 0.42, 0.08, 12, colors.ironDark, { groundY: roofY });
    // Louvered screen walls around HVAC
    for (let lv = 0; lv < 3; lv++) {
      const ly = roofY + 0.34 + lv * 0.28;
      mh.addBox(hvacX, ly, hvacZ + 0.95, 2.15, 0.08, 0.05, colors.bronze, { groundY: roofY });
      mh.addBox(hvacX - 1.08, ly, hvacZ, 0.05, 0.08, 1.9, colors.bronze, { groundY: roofY });
    }
  }

  // Warm beige/terracotta water tank (tinaco) on low concrete riser
  const tx = x1 - 1.7;
  const tz = z1 - 2.2;
  if (w >= 6.0 && d >= 6.0) {
    pools.parapet.get(40).addBox(tx, roofY + 0.25, tz, 1.18, 0.32, 1.18, colors.whiteRoof, { groundY: roofY });
    pools.iron.get(180).addCylinder(tx, roofY + 0.41, tz, 0.52, 0.52, 1.05, 12, colors.tinacoWarm, { groundY: roofY });
    pools.iron.get(60).addCylinder(tx, roofY + 1.46, tz, 0.54, 0.38, 0.14, 12, shadeColor(colors.tinacoWarm, 0.9), { groundY: roofY });
  }
}

function buildC128() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C128_Providencia_Corredor_Av_Pablo_Neruda_Oriente");

  // Warm Zero-Blue PBR Materials (Providencia Guadalajara palette)
  const matAsphalt = scene.addMaterial("Asfalto_Av_Pablo_Neruda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Providencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matTactile = scene.addMaterial("Franja_Tactil_Amarilla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matFacade = scene.addMaterial("Fachadas_Providencia_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Aluminio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Calido_Ambar", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.11,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmLed = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.62, 0.18],
    doubleSided: true,
  });

  // Palette (strictly warm, zero cool-blue/cyan hexes)
  const colCream = hexToLinear("#EAE1D2");
  const colCantera = hexToLinear("#C8B398");
  const colWarmStucco = hexToLinear("#DFD2BE");
  const colSand = hexToLinear("#D1BB9B");
  const colTerra = hexToLinear("#8A5A3B");
  const colTerraBright = hexToLinear("#B4623C");
  const colCharcoal = hexToLinear("#46423D");
  const colAsphalt = hexToLinear("#332F2C");
  const colAsphaltWear = hexToLinear("#413C37");
  const colConcrete = hexToLinear("#CEC6B8");
  const colCurb = hexToLinear("#B5AC9D");
  const colApron = hexToLinear("#A69E91");
  const colTactile = hexToLinear("#E6A82E");
  const colWhiteRoof = hexToLinear("#E7E0D4");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3D7A56");
  const colPrimavera = hexToLinear("#E8A838");
  const colJacarandaWarm = hexToLinear("#8F5B6B"); // Warm mauve-plum blossom (zero cool blue)
  const colBark = hexToLinear("#573D2B");
  const colSoil = hexToLinear("#4E3C2D");
  const colBronze = hexToLinear("#9C6F42");
  const colIronDark = hexToLinear("#2B2724");
  const colGlass = hexToLinear("#4A3D31");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colSolarPanel = hexToLinear("#4A3D34");
  const colHvac = hexToLinear("#8A8277");
  const colTinaco = hexToLinear("#C2A98E");

  const colors = {
    trim: colCantera,
    glass: colGlass,
    ironDark: colIronDark,
    bronze: colBronze,
    parapet: colCream,
    terra: colTerraBright,
    whiteRoof: colWhiteRoof,
    solarPanel: colSolarPanel,
    hvacBody: colHvac,
    tinacoWarm: colTinaco,
  };

  // Spatial layout: 68m (X: -34..+34) x 92m (Z: -46..+46), Y min = 0.0000m, Y max <= 18.0m
  //   South Street (Av. Pablo Neruda): Z in [+35.5, +46.0]
  //   South Block +Z Front Banqueta (0.16m): Z in [+29.0, +35.5]
  //   South Facade Block Stepped: X in [-29, +29], Z in [+6.0, +29.0]  (+Z main facade at Z=+29.00)
  //     -> entrance_main: hollow portal X in [-2.1, +2.1] (4.2m wide), Y in [0.16, 4.36] (4.2m tall), Z=+29.0 -> +22.8 (6.2m deep)
  //   Mid-Block Cross-Street Corridor: Z in [-7.0, +6.0] (with banquetas Z: +3..+6 and Z: -7..-4, carriageway Z: -4..+3)
  //   North Facade Block Stepped: X in [-29, +29], Z in [-32.0, -7.0]
  //   North Sidewalk (0.16m): Z in [-38.0, -32.0]
  //   North Service Street: Z in [-46.0, -38.0]
  //   East/West Side Streets: X in [-34.0, -31.5] and X in [+31.5, +34.0]
  const H_CURB = 0.16;
  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (asphalt bed Y=0.000 + 0.16m raised sidewalks & crosswalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "neruda_asphalt_bed");
    const poolWalk = createPrimPool(grp, matConcrete, "neruda_banquetas");
    const poolCurb = createPrimPool(grp, matConcrete, "neruda_beveled_curbs");
    const poolMark = createPrimPool(grp, matTactile, "neruda_road_markings");

    // Base continuous asphalt bed resting cleanly at Y = 0.0000m (exact 68 x 92m)
    poolRoad.get(40).addBox(0, 0.01, 0, 68.0, 0.02, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle crowned road surface patch on Av. Pablo Neruda (+Z carriageway: Z in [+35.5, +46.0])
    addTiledPatch(
      poolRoad,
      68,
      10,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 35.5 + v * 10.5;
        const crown = 0.022 * Math.sin(v * Math.PI);
        return [x, 0.02 + crown, z];
      },
      (u, v) => (v > 0.25 && v < 0.75 ? shadeColor(colAsphaltWear, 0.96 + 0.04 * Math.sin(u * 30)) : colAsphalt),
      { groundY: 0.0, aoStrength: 0.18, uvScaleU: 8, uvScaleV: 2 }
    );

    // Mid-block corridor carriageway (Z in [-4.0, +3.0])
    addTiledPatch(
      poolRoad,
      56,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -4.0 + v * 7.0;
        return [x, 0.02 + 0.016 * Math.sin(v * Math.PI), z];
      },
      () => colAsphaltWear,
      { groundY: 0.0, aoStrength: 0.18, uvScaleU: 7, uvScaleV: 1.5 }
    );

    // Road lane dashes & pedestrian zebra crosswalks (warm cream/amber)
    for (let x = -28; x <= 28; x += 6.5) {
      poolWalk.get(24).addBox(x, 0.044, 40.75, 2.8, 0.008, 0.18, colCream, { skipBottom: true, groundY: 0.0 });
    }
    // Crosswalk zebra stripes at X = ±30.5 on Av. Pablo Neruda & mid-block
    for (const cx of [-30.0, 30.0]) {
      for (let z = 36.2; z <= 45.2; z += 1.0) {
        poolWalk.get(24).addBox(cx, 0.043, z, 2.6, 0.008, 0.45, shadeColor(colCream, 0.95), { skipBottom: true, groundY: 0.0 });
      }
      for (let z = -3.4; z <= 2.4; z += 0.95) {
        poolWalk.get(24).addBox(cx, 0.038, z, 2.2, 0.008, 0.42, shadeColor(colCream, 0.95), { skipBottom: true, groundY: 0.0 });
      }
    }
    // Warm amber centerline guide stripe on Av. Pablo Neruda
    poolMark.get(24).addBox(0, 0.045, 45.65, 62.0, 0.008, 0.14, colAmber, { skipBottom: true, groundY: 0.0 });

    // South Block 0.16m raised banqueta perimeter (front +Z, rear +mid, east/west)
    addBeveledBanqueta(poolWalk, poolCurb, -31.5, 31.5, 29.0, 35.5, H_CURB, colConcrete, colCurb);
    addBeveledBanqueta(poolWalk, poolCurb, -31.5, 31.5, 3.0, 6.0, H_CURB, colConcrete, colCurb);
    addBeveledBanqueta(poolWalk, poolCurb, -31.5, -29.0, 6.0, 29.0, H_CURB, colConcrete, colCurb);
    addBeveledBanqueta(poolWalk, poolCurb, 29.0, 31.5, 6.0, 29.0, H_CURB, colConcrete, colCurb);

    // North Block 0.16m raised banqueta perimeter
    addBeveledBanqueta(poolWalk, poolCurb, -31.5, 31.5, -7.0, -4.0, H_CURB, colConcrete, colCurb);
    addBeveledBanqueta(poolWalk, poolCurb, -31.5, 31.5, -38.0, -32.0, H_CURB, colConcrete, colCurb);
    addBeveledBanqueta(poolWalk, poolCurb, -31.5, -29.0, -32.0, -7.0, H_CURB, colConcrete, colCurb);
    addBeveledBanqueta(poolWalk, poolCurb, 29.0, 31.5, -32.0, -7.0, H_CURB, colConcrete, colCurb);

    // Paved pedestrian base under building blocks so alleys/courtyards never leak asphalt
    poolWalk.get(40).addBox(0, H_CURB * 0.5, 17.5, 58.0, H_CURB, 23.0, shadeColor(colConcrete, 0.92), { groundY: 0.0 });
    poolWalk.get(40).addBox(0, H_CURB * 0.5, -19.5, 58.0, H_CURB, 25.0, shadeColor(colConcrete, 0.92), { groundY: 0.0 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (yellow truncated-dome tactile pads & sloped ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "ramp_slopes");
    const poolTact = createPrimPool(grp, matTactile, "tactile_domes");

    const addCornerRamp = (cx, cz, dirX, dirZ) => {
      // Sloped concrete ramp wing descending from Y=0.16 to Y=0.025
      const rw = 1.65;
      const rl = 1.45;
      const m = poolConc.get(48);
      const x0 = cx - rw * 0.5, x1 = cx + rw * 0.5;
      const zHi = cz, zLo = cz + dirZ * rl;
      const pHiL = [x0, H_CURB + 0.004, zHi];
      const pHiR = [x1, H_CURB + 0.004, zHi];
      const pLoR = [x1, 0.028, zLo];
      const pLoL = [x0, 0.028, zLo];
      if (dirZ > 0) {
        m.addFlatQuad(pLoL, pLoR, pHiR, pHiL, colConcrete, { groundY: 0.0 });
      } else {
        m.addFlatQuad(pHiL, pHiR, pLoR, pLoL, colConcrete, { groundY: 0.0 });
      }
      // Flared side cheeks
      m.addFlatQuad([x0 - 0.35, H_CURB + 0.004, zHi], pHiL, pLoL, [x0 - 0.35, 0.028, zLo], shadeColor(colConcrete, 0.90), { groundY: 0.0 });
      m.addFlatQuad(pHiR, [x1 + 0.35, H_CURB + 0.004, zHi], [x1 + 0.35, 0.028, zLo], pLoR, shadeColor(colConcrete, 0.90), { groundY: 0.0 });

      // Tactile yellow warning strip at top of ramp + truncated domes
      const padZ = cz + dirZ * 0.25;
      poolTact.get(24).addBox(cx, H_CURB + 0.009, padZ, rw - 0.08, 0.016, 0.62, colTactile, { skipBottom: true, groundY: 0.0 });
      const md = poolTact.get(160);
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          md.addBox(cx + ix * 0.20, H_CURB + 0.024, padZ + iz * 0.16, 0.075, 0.018, 0.075, shadeColor(colTactile, 1.04), { skipBottom: true, groundY: 0.0 });
        }
      }
      // Side direction warning indicator if corner faces X road
      if (dirX !== 0) {
        poolTact.get(24).addBox(cx + dirX * 1.15, H_CURB + 0.009, cz - dirZ * 0.9, 0.58, 0.016, 1.4, colTactile, { skipBottom: true, groundY: 0.0 });
      }
    };

    // 4 corners on South block + 4 corners on North block
    addCornerRamp(-29.8, 34.1, -1, 1);
    addCornerRamp(29.8, 34.1, 1, 1);
    addCornerRamp(-29.8, 4.4, -1, -1);
    addCornerRamp(29.8, 4.4, 1, -1);
    addCornerRamp(-29.8, -5.4, -1, 1);
    addCornerRamp(29.8, -5.4, 1, 1);
    addCornerRamp(-29.8, -36.6, -1, -1);
    addCornerRamp(29.8, -36.6, 1, -1);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (flared vehicular curb cuts along both fronts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "driveway_aprons");
    const poolIron = createPrimPool(grp, matIron, "driveway_drains");

    const addApron = (cx, zCurb, dirZ, width = 4.6) => {
      const m = poolConc.get(64);
      const x0 = cx - width * 0.5, x1 = cx + width * 0.5;
      const zIn = zCurb - dirZ * 2.2;
      const zOut = zCurb + dirZ * 0.05;
      // Gently sloped vehicular apron
      if (dirZ > 0) {
        m.addFlatQuad([x0, 0.032, zOut], [x1, 0.032, zOut], [x1, H_CURB + 0.005, zIn], [x0, H_CURB + 0.005, zIn], colApron, { groundY: 0.0 });
      } else {
        m.addFlatQuad([x0, H_CURB + 0.005, zIn], [x1, H_CURB + 0.005, zIn], [x1, 0.032, zOut], [x0, 0.032, zOut], colApron, { groundY: 0.0 });
      }
      // Flared triangular-style side wings
      m.addFlatQuad([x0 - 0.85, H_CURB + 0.005, zOut], [x0, 0.032, zOut], [x0, H_CURB + 0.005, zIn], [x0 - 0.85, H_CURB + 0.005, zIn], shadeColor(colApron, 0.90), { groundY: 0.0 });
      m.addFlatQuad([x1, 0.032, zOut], [x1 + 0.85, H_CURB + 0.005, zOut], [x1 + 0.85, H_CURB + 0.005, zIn], [x1, H_CURB + 0.005, zIn], shadeColor(colApron, 0.90), { groundY: 0.0 });

      // Cast-iron gutter trench grate across apron mouth
      const mg = poolIron.get(160);
      mg.addBox(cx, 0.036, zOut - dirZ * 0.14, width - 0.1, 0.015, 0.24, colIronDark, { skipBottom: true, groundY: 0.0 });
      for (let gx = x0 + 0.25; gx < x1 - 0.2; gx += 0.28) {
        mg.addBox(gx, 0.044, zOut - dirZ * 0.14, 0.06, 0.012, 0.20, shadeColor(colIronDark, 1.35), { skipBottom: true, groundY: 0.0 });
      }
    };

    // Av. Pablo Neruda south block driveways (clear of entrance_main at X=0!)
    addApron(-20.0, 35.48, 1, 4.4);
    addApron(20.0, 35.48, 1, 4.4);
    // North block driveways facing north street
    addApron(-18.5, -37.98, -1, 4.2);
    addApron(18.5, -37.98, -1, 4.2);
    // Mid-block service apron
    addApron(-14.0, -4.02, 1, 4.0);
    addApron(14.0, 3.02, -1, 4.0);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside sidewalk pits/planters!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "tree_pit_curbs");
    const poolBot = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");
    const poolSoil = createPrimPool(grp, matTerracotta, "tree_pit_soil");

    const addStreetTreePit = (tx, tz, kind, height, seed) => {
      const pitS = 1.9;
      const rimH = 0.08;
      // Low beveled granite/concrete pit border frame on the 0.16m banqueta
      const mp = poolPit.get(110);
      mp.addBox(tx, H_CURB + rimH * 0.5, tz + pitS * 0.5, pitS + 0.24, rimH, 0.14, colCurb, { groundY: H_CURB });
      mp.addBox(tx, H_CURB + rimH * 0.5, tz - pitS * 0.5, pitS + 0.24, rimH, 0.14, colCurb, { groundY: H_CURB });
      mp.addBox(tx - pitS * 0.5, H_CURB + rimH * 0.5, tz, 0.14, rimH, pitS - 0.1, colCurb, { groundY: H_CURB });
      mp.addBox(tx + pitS * 0.5, H_CURB + rimH * 0.5, tz, 0.14, rimH, pitS - 0.1, colCurb, { groundY: H_CURB });
      // Mulch soil bed inside pit
      poolSoil.get(24).addBox(tx, H_CURB + 0.02, tz, pitS - 0.12, 0.04, pitS - 0.12, colSoil, { skipBottom: true, groundY: H_CURB });

      const foliageCol = kind === "jacaranda" ? colJacarandaWarm : kind === "primavera" ? colPrimavera : colFoliage;
      poolBot.get(2600).addTreeCluster(tx, H_CURB + 0.04, tz, 1, 0.0, height, colBark, foliageCol, {
        seed,
        planter: false,
        trunkSegs: 8,
        canopyLatSegs: 6,
        canopyLonSegs: 9,
        groundY: H_CURB,
      });

      // Small corner accent agave / shrub tufts inside soil bed
      for (const [ox, oz] of [[-0.58, -0.55], [0.58, 0.55]]) {
        poolBot.get(180).addSphere(tx + ox, H_CURB + 0.22, tz + oz, 0.24, 0.18, 0.24, 5, 6, colJade, { groundY: H_CURB });
      }
    };

    // Av. Pablo Neruda +Z front banqueta (Z = +33.4, strictly off-asphalt, clear of entrance_main X=0 & driveways X=±20)
    const frontTrees = [
      [-26.0, 33.4, "jacaranda", 8.2, 12801],
      [-11.8, 33.4, "primavera", 7.8, 12802],
      [-5.6, 33.4, "jacaranda", 8.4, 12803],
      [5.6, 33.4, "primavera", 8.0, 12804],
      [11.8, 33.4, "jacaranda", 8.5, 12805],
      [26.0, 33.4, "primavera", 7.6, 12806],
    ];
    for (const [tx, tz, kind, h, sd] of frontTrees) {
      addStreetTreePit(tx, tz, kind, h, sd);
    }

    // North sidewalk tree pits (Z = -35.8, clear of driveways at ±18.5)
    const northTrees = [
      [-25.5, -35.8, "primavera", 7.8, 12811],
      [-10.5, -35.8, "jacaranda", 8.3, 12812],
      [0.0, -35.8, "ficus", 8.0, 12813],
      [10.5, -35.8, "primavera", 8.1, 12814],
      [25.5, -35.8, "jacaranda", 7.7, 12815],
    ];
    for (const [tx, tz, kind, h, sd] of northTrees) {
      addStreetTreePit(tx, tz, kind, h, sd);
    }

    // Mid-block pocket planters strictly on raised banquetas (Z=+4.5 and Z=-5.5)
    for (const [tx, tz, kind, h, sd] of [
      [-22.0, 4.5, "jacaranda", 6.8, 12821],
      [0.0, 4.5, "primavera", 6.6, 12822],
      [22.0, 4.5, "ficus", 6.9, 12823],
      [-22.0, -5.5, "primavera", 6.7, 12824],
      [0.0, -5.5, "jacaranda", 6.8, 12825],
      [22.0, -5.5, "ficus", 6.6, 12826],
    ]) {
      addStreetTreePit(tx, tz, kind, h, sd);
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (+Z main front on Av. Pablo Neruda at Z=+29.00)
  //    Center bay (X in [-7.5, +7.5]) leaves a TRUE HOLLOW OPENING for entrance_main:
  //      X in [-2.10, +2.10] (width 4.20m >= 2.8m), Y in [0.16, 4.36] (height 4.20m >= 3.4m)
  //      Z from +29.00 inward to +22.80 (depth 6.20m >= 4.8m)
  // =========================================================================
  const southRoofs = [];
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacade, "south_walls");
    const poolGlass = createPrimPool(grp, matGlass, "south_glazing");
    const poolIron = createPrimPool(grp, matIron, "south_balconies_iron");
    const poolTrim = createPrimPool(grp, matConcrete, "south_trim_cornices");
    const pools = { wall: poolWall, glass: poolGlass, iron: poolIron, trim: poolTrim };

    // 5 stepped buildings across X in [-29, +29], depth Z in [+6.0, +29.0]
    const southBays = [
      { x0: -29.0, x1: -18.0, z0: 7.2, z1: 28.4, floors: 3, fh: 3.4, col: colWarmStucco, hasArcade: true },
      { x0: -18.0, x1: -7.5,  z0: 6.4, z1: 29.0, floors: 4, fh: 3.45, col: colCream, hasArcade: false },
      { x0: -7.5,  x1: 7.5,   z0: 6.2, z1: 29.0, floors: 5, fh: 3.25, col: colCantera, isPortalBay: true },
      { x0: 7.5,   x1: 18.0,  z0: 6.4, z1: 29.0, floors: 4, fh: 3.4, col: colSand, hasArcade: false },
      { x0: 18.0,  x1: 29.0,  z0: 7.4, z1: 28.2, floors: 3, fh: 3.35, col: colCream, hasArcade: true },
    ];

    for (let bi = 0; bi < southBays.length; bi++) {
      const b = southBays[bi];
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const totalH = b.floors * b.fh;
      const topY = H_CURB + totalH;
      southRoofs.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, roofY: topY, seed: 20 + bi });

      if (b.isPortalBay) {
        // Split center bay around hollow entrance_main portal:
        //   Opening X in [-2.1, +2.1], Y in [0.16, 4.36], Z in [+22.8, +29.0]
        const openHalfW = 2.10;
        const openH = 4.20;
        const openTopY = H_CURB + openH;
        const vestZBack = 22.80;

        // Solid rear body behind vestibule (Z: 6.2 -> 22.8)
        poolWall.get(40).addBox(cx, H_CURB + totalH * 0.5, (b.z0 + vestZBack) * 0.5, w, totalH, vestZBack - b.z0, b.col, { groundY: H_CURB });

        // Left flanking wing (X: -7.5 -> -2.1, Z: 22.8 -> 29.0, full height)
        const lw = -openHalfW - b.x0;
        poolWall.get(40).addBox(b.x0 + lw * 0.5, H_CURB + totalH * 0.5, (vestZBack + b.z1) * 0.5, lw, totalH, b.z1 - vestZBack, b.col, { groundY: H_CURB });

        // Right flanking wing (X: +2.1 -> +7.5, Z: 22.8 -> 29.0, full height)
        const rw = b.x1 - openHalfW;
        poolWall.get(40).addBox(openHalfW + rw * 0.5, H_CURB + totalH * 0.5, (vestZBack + b.z1) * 0.5, rw, totalH, b.z1 - vestZBack, b.col, { groundY: H_CURB });

        // Upper transom / floors above the portal opening (X: -2.1 -> +2.1, Y: 4.36 -> topY, Z: 22.8 -> 29.0)
        const upperH = topY - openTopY;
        poolWall.get(40).addBox(cx, openTopY + upperH * 0.5, (vestZBack + b.z1) * 0.5, openHalfW * 2, upperH, b.z1 - vestZBack, b.col, { groundY: H_CURB });

        // Ground-floor flanking stone plinths + storefront glazing left & right of portal
        for (const sideX of [-1, 1]) {
          const sx = sideX * 4.8;
          poolTrim.get(32).addBox(sx, H_CURB + 0.35, b.z1 + 0.08, 4.9, 0.70, 0.22, colCharcoal, { groundY: H_CURB });
          addRecessedWindow(pools, sx, H_CURB + 0.85, b.z1, 1, 3.2, 2.7, 0.35, colors, false);
        }

        // Upper floors windows & wrought-iron balconies (skip Y=0.16..4.36 center!)
        for (let fl = 1; fl < b.floors; fl++) {
          const wy = H_CURB + fl * b.fh + 0.45;
          // Continuous floor molding band (only on upper floors above portal!)
          poolTrim.get(40).addBox(cx, H_CURB + fl * b.fh, b.z1 + 0.12, w + 0.25, 0.22, 0.28, colCream, { groundY: H_CURB });
          for (const wx of [-4.8, 0.0, 4.8]) {
            addRecessedWindow(pools, wx, wy, b.z1, 1, 2.4, 2.05, 0.32, colors, fl >= 1 && fl <= 3);
          }
          // Rear mid-block facade windows
          for (const wx of [-4.8, 0.0, 4.8]) {
            addRecessedWindow(pools, wx, wy, b.z0, -1, 2.2, 1.9, 0.28, colors, fl === 2);
          }
        }
        // Classical wrap cornice at roofline
        poolTrim.get(220).addCorniceProfile(cx, topY - 0.55, cz, w, 0.42, null, colCream, {
          wrapRect: [w + 0.12, d + 0.12],
          height: 0.55,
          groundY: H_CURB,
        });
      } else {
        // Standard stepped building volume
        poolWall.get(40).addBox(cx, H_CURB + totalH * 0.5, cz, w, totalH, d, b.col, { groundY: H_CURB });
        // Ground-floor dark basalt plinth
        poolTrim.get(32).addBox(cx, H_CURB + 0.38, b.z1 + 0.06, w + 0.1, 0.76, 0.18, colCharcoal, { groundY: H_CURB });
        poolTrim.get(32).addBox(cx, H_CURB + 0.38, b.z0 - 0.06, w + 0.1, 0.76, 0.18, colCharcoal, { groundY: H_CURB });

        // Optional colonial arcade (portales) on outer bays
        if (b.hasArcade) {
          poolTrim.get(600).addArcadeRow(cx, H_CURB, b.z1 + 0.55, 3, 3.2, b.fh - 0.1, 0.72, 0.48, colCream, {
            keystone: true,
            plinth: true,
            cornice: true,
            groundY: H_CURB,
          });
        }

        // Front (+Z) & Rear (-Z) windows across bays and floors
        const nWin = Math.max(2, Math.floor(w / 3.4));
        const stepX = w / nWin;
        for (let fl = 0; fl < b.floors; fl++) {
          const fy = H_CURB + fl * b.fh;
          if (fl > 0) {
            poolTrim.get(32).addBox(cx, fy, b.z1 + 0.1, w + 0.2, 0.20, 0.24, colCream, { groundY: H_CURB });
            poolTrim.get(32).addBox(cx, fy, b.z0 - 0.1, w + 0.2, 0.20, 0.24, colCream, { groundY: H_CURB });
          }
          for (let wi = 0; wi < nWin; wi++) {
            const wx = b.x0 + (wi + 0.5) * stepX;
            const wy = fy + (fl === 0 ? 0.8 : 0.5);
            const wh = fl === 0 ? 2.25 : 1.92;
            const ww = Math.min(2.25, stepX * 0.62);
            if (!(b.hasArcade && fl === 0)) {
              addRecessedWindow(pools, wx, wy, b.z1, 1, ww, wh, 0.30, colors, fl >= 1 && (wi + bi) % 2 === 0);
            }
            addRecessedWindow(pools, wx, wy, b.z0, -1, ww * 0.9, wh * 0.9, 0.26, colors, fl === 2 && wi === 1);
          }
        }

        // Roofline cornice molding
        poolTrim.get(220).addCorniceProfile(cx, topY - 0.48, cz, w, 0.38, null, colCream, {
          wrapRect: [w + 0.10, d + 0.10],
          height: 0.48,
          groundY: H_CURB,
        });
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE HOLLOW WALKABLE PORTAL at localX=0, localZ=+29.0, side="+Z")
  //    Width: 4.20m (>=2.8m), Height: 4.20m (>=3.4m), Hollow Depth: 6.20m (>=4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matFacade, "portal_stone_jambs");
    const poolWood = createPrimPool(grp, matTerracotta, "portal_parota_trim");
    const poolIron = createPrimPool(grp, matIron, "portal_bronze_canopy");
    const poolLed = createPrimPool(grp, matWarmLed, "portal_warm_cove");
    const poolGlass = createPrimPool(grp, matGlass, "portal_transom_glass");

    const openHalfW = 2.10;
    const openH = 4.20;
    const zFront = 29.00;
    const zBack = 22.80; // 6.20m hollow walkable depth!
    const vestMidZ = (zFront + zBack) * 0.5;
    const vestDepth = zFront - zBack;

    // Sculpted cantera side jambs framing the 4.2m wide portal
    for (const sx of [-1, 1]) {
      const jx = sx * (openHalfW + 0.22);
      poolStone.get(40).addBox(jx, H_CURB + openH * 0.5, zFront + 0.08, 0.44, openH, 0.56, colCream, { groundY: H_CURB });
      // Interior vestibule paneled stone walls lining the hollow corridor
      poolStone.get(40).addBox(sx * (openHalfW + 0.08), H_CURB + openH * 0.5, vestMidZ, 0.16, openH, vestDepth, colWarmStucco, { groundY: H_CURB });
      // Interior parota wood pilasters
      for (const pz of [24.2, 26.2, 28.0]) {
        poolWood.get(32).addBox(sx * (openHalfW - 0.02), H_CURB + openH * 0.5, pz, 0.12, openH - 0.12, 0.24, colTerra, { groundY: H_CURB });
      }
      // Subtle recessed warm-amber linear wall wash inside vestibule
      poolLed.get(24).addBox(sx * (openHalfW - 0.03), H_CURB + 3.45, vestMidZ, 0.05, 0.09, vestDepth - 0.6, colAmber, { groundY: H_CURB });
    }

    // Hollow vestibule polished stone floor at Y = 0.16m (flush with sidewalk, zero step obstruction!)
    poolStone.get(24).addBox(0, H_CURB + 0.01, vestMidZ + 0.2, openHalfW * 2, 0.02, vestDepth + 0.4, shadeColor(colCream, 0.94), { skipBottom: true, groundY: H_CURB });

    // Coffered warm-wood ceiling inside the hollow vestibule (at Y = 4.36m)
    poolWood.get(32).addBox(0, H_CURB + openH - 0.06, vestMidZ, openHalfW * 2, 0.12, vestDepth, colTerra, { groundY: H_CURB });
    for (let rz = 23.6; rz <= 28.4; rz += 1.2) {
      poolWood.get(24).addBox(0, H_CURB + openH - 0.16, rz, openHalfW * 2 - 0.12, 0.12, 0.18, shadeColor(colTerra, 0.85), { groundY: H_CURB });
    }
    // Warm OLED ceiling cove strip
    poolLed.get(24).addBox(0, H_CURB + openH - 0.24, vestMidZ, 0.28, 0.04, vestDepth - 0.9, colAmber, { groundY: H_CURB });

    // Back wall of hollow vestibule (at Z = 22.80) with recessed glazed lobby door frame
    poolStone.get(32).addBox(0, H_CURB + openH * 0.5, zBack + 0.08, openHalfW * 2, openH, 0.16, colCantera, { groundY: H_CURB });
    poolGlass.get(24).addBox(0, H_CURB + 1.55, zBack + 0.19, 2.2, 2.8, 0.06, colGlass, { groundY: H_CURB });
    poolIron.get(80).addBox(-1.1, H_CURB + 1.55, zBack + 0.21, 0.08, 2.85, 0.08, colBronze, { groundY: H_CURB });
    poolIron.get(80).addBox(1.1, H_CURB + 1.55, zBack + 0.21, 0.08, 2.85, 0.08, colBronze, { groundY: H_CURB });
    poolIron.get(80).addBox(0, H_CURB + 1.55, zBack + 0.21, 0.06, 2.85, 0.08, colBronze, { groundY: H_CURB });

    // Sculpted projecting bronze & wood canopy marquee over the +Z entrance (Z: +29.0 -> +31.6)
    const canopyY = H_CURB + openH + 0.14;
    poolIron.get(40).addBox(0, canopyY, zFront + 1.32, 6.2, 0.24, 2.65, colIronDark, { groundY: H_CURB });
    poolIron.get(40).addBox(0, canopyY + 0.13, zFront + 1.32, 6.32, 0.07, 2.75, colBronze, { groundY: H_CURB });
    // Timber soffit slats under marquee
    for (let sx = -2.6; sx <= 2.6; sx += 0.52) {
      poolWood.get(24).addBox(sx, canopyY - 0.14, zFront + 1.28, 0.26, 0.06, 2.35, colTerraBright, { groundY: H_CURB });
    }
    // Warm amber marquee fascia accent strip
    poolLed.get(24).addBox(0, canopyY, zFront + 2.67, 5.8, 0.09, 0.05, colAmber, { groundY: H_CURB });
    // Diagonal bronze tension tie-rods anchoring marquee to facade
    for (const sideX of [-2.4, 2.4]) {
      poolIron.get(64).addTube(
        [[sideX, canopyY + 0.14, zFront + 2.15], [sideX, canopyY + 1.45, zFront + 0.04]],
        0.035,
        8,
        colBronze,
        { groundY: H_CURB }
      );
    }

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (X in [-29, +29], Z in [-32.0, -7.0])
  // =========================================================================
  const northRoofs = [];
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matFacade, "north_walls");
    const poolGlass = createPrimPool(grp, matGlass, "north_glazing");
    const poolIron = createPrimPool(grp, matIron, "north_balconies_iron");
    const poolTrim = createPrimPool(grp, matConcrete, "north_trim_cornices");
    const pools = { wall: poolWall, glass: poolGlass, iron: poolIron, trim: poolTrim };

    const northBays = [
      { x0: -29.0, x1: -17.5, z0: -31.2, z1: -7.5, floors: 3, fh: 3.35, col: colSand },
      { x0: -17.5, x1: -5.5,  z0: -32.0, z1: -7.0, floors: 4, fh: 3.45, col: colCream },
      { x0: -5.5,  x1: 6.5,   z0: -31.6, z1: -7.2, floors: 5, fh: 3.20, col: colWarmStucco },
      { x0: 6.5,   x1: 18.0,  z0: -32.0, z1: -7.0, floors: 4, fh: 3.38, col: colCantera },
      { x0: 18.0,  x1: 29.0,  z0: -31.0, z1: -7.8, floors: 2, fh: 3.80, col: colCream },
    ];

    for (let bi = 0; bi < northBays.length; bi++) {
      const b = northBays[bi];
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const totalH = b.floors * b.fh;
      const topY = H_CURB + totalH;
      northRoofs.push({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, roofY: topY, seed: 40 + bi });

      poolWall.get(40).addBox(cx, H_CURB + totalH * 0.5, cz, w, totalH, d, b.col, { groundY: H_CURB });
      poolTrim.get(32).addBox(cx, H_CURB + 0.36, b.z1 + 0.06, w + 0.08, 0.72, 0.16, colCharcoal, { groundY: H_CURB });
      poolTrim.get(32).addBox(cx, H_CURB + 0.36, b.z0 - 0.06, w + 0.08, 0.72, 0.16, colCharcoal, { groundY: H_CURB });

      const nWin = Math.max(2, Math.floor(w / 3.5));
      const stepX = w / nWin;
      for (let fl = 0; fl < b.floors; fl++) {
        const fy = H_CURB + fl * b.fh;
        if (fl > 0) {
          poolTrim.get(32).addBox(cx, fy, b.z1 + 0.1, w + 0.18, 0.19, 0.22, colCream, { groundY: H_CURB });
          poolTrim.get(32).addBox(cx, fy, b.z0 - 0.1, w + 0.18, 0.19, 0.22, colCream, { groundY: H_CURB });
        }
        for (let wi = 0; wi < nWin; wi++) {
          const wx = b.x0 + (wi + 0.5) * stepX;
          const wy = fy + (fl === 0 ? 0.78 : 0.48);
          const wh = fl === 0 ? 2.15 : 1.92;
          const ww = Math.min(2.2, stepX * 0.62);
          addRecessedWindow(pools, wx, wy, b.z1, 1, ww, wh, 0.28, colors, fl >= 1 && (wi + bi) % 2 === 1);
          addRecessedWindow(pools, wx, wy, b.z0, -1, ww * 0.92, wh * 0.92, 0.28, colors, fl >= 1 && wi % 2 === 0);
        }
      }

      poolTrim.get(220).addCorniceProfile(cx, topY - 0.46, cz, w, 0.36, null, colCream, {
        wrapRect: [w + 0.10, d + 0.10],
        height: 0.46,
        groundY: H_CURB,
      });
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (all rooftops across South & North blocks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const pools = {
      parapet: createPrimPool(grp, matFacade, "azotea_parapets"),
      terra: createPrimPool(grp, matTerracotta, "azotea_terracotta"),
      deck: createPrimPool(grp, matConcrete, "azotea_decks"),
      glass: createPrimPool(grp, matGlass, "azotea_skylights"),
      iron: createPrimPool(grp, matIron, "azotea_hvac_solar_tinacos"),
    };

    for (const r of southRoofs) {
      addAzoteaFixtures(pools, r.x0, r.x1, r.z0, r.z1, r.roofY, r.seed, colors);
    }
    for (const r of northRoofs) {
      addAzoteaFixtures(pools, r.x0, r.x1, r.z0, r.z1, r.roofY, r.seed, colors);
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (poles, warm OLED luminaires, bollards, benches, street sign)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "street_poles_bollards");
    const poolLed = createPrimPool(grp, matWarmLed, "street_warm_oled");
    const poolWood = createPrimPool(grp, matTerracotta, "street_benches_signs");
    const poolSign = createPrimPool(grp, matFacade, "street_sign_plaques");

    const addStreetLamp = (lx, lz, armDirZ) => {
      const poleH = 6.2;
      const mi = poolIron.get(180);
      // Cast-iron fluted base & tapered shaft
      mi.addCylinder(lx, H_CURB, lz, 0.19, 0.14, 0.95, 10, colIronDark, { groundY: H_CURB });
      mi.addCylinder(lx, H_CURB + 0.95, lz, 0.11, 0.065, poleH - 0.95, 10, colIronDark, { groundY: H_CURB });
      // Curved bracket arm reaching toward carriageway
      const armEndZ = lz + armDirZ * 1.35;
      mi.addTube(
        [
          [lx, H_CURB + poleH - 0.15, lz],
          [lx, H_CURB + poleH + 0.25, lz + armDirZ * 0.55],
          [lx, H_CURB + poleH + 0.32, armEndZ],
        ],
        0.045,
        8,
        colBronze,
        { groundY: H_CURB }
      );
      // Luminaire hood & warm amber OLED diffuser
      mi.addBox(lx, H_CURB + poleH + 0.28, armEndZ, 0.42, 0.12, 0.72, colIronDark, { groundY: H_CURB });
      poolLed.get(24).addBox(lx, H_CURB + poleH + 0.20, armEndZ, 0.32, 0.06, 0.58, colAmber, { groundY: H_CURB });
    };

    // Streetlamps along Av. Pablo Neruda +Z curb, mid-block corridor, and North curb
    for (const lx of [-23.0, -8.8, 8.8, 23.0]) {
      addStreetLamp(lx, 34.7, 1);
    }
    for (const lx of [-18.0, 0.0, 18.0]) {
      addStreetLamp(lx, -37.2, -1);
    }
    for (const lx of [-15.0, 15.0]) {
      addStreetLamp(lx, 3.6, -1);
    }

    // Cast-iron cylindrical pedestrian bollards flanking entrance_main & corners
    const addBollard = (bx, bz) => {
      const mi = poolIron.get(80);
      mi.addCylinder(bx, H_CURB, bz, 0.095, 0.085, 0.86, 10, colIronDark, { groundY: H_CURB });
      mi.addCylinder(bx, H_CURB + 0.86, bz, 0.085, 0.055, 0.06, 10, colBronze, { groundY: H_CURB });
      poolLed.get(32).addRing(bx, H_CURB + 0.72, bz, 0.072, 0.091, 0.045, 10, colAmber, { groundY: H_CURB });
    };

    for (const bx of [-3.3, -2.1, 2.1, 3.3, -15.5, 15.5, -28.0, 28.0]) {
      addBollard(bx, 34.85);
    }
    for (const bx of [-27.5, -13.0, 13.0, 27.5]) {
      addBollard(bx, 3.55);
      addBollard(bx, -4.55);
    }

    // Slatted parota wood & cast-iron sidewalk benches
    const addBench = (bx, bz) => {
      const mi = poolIron.get(64);
      const mw = poolWood.get(96);
      for (const ox of [-0.72, 0.72]) {
        mi.addBox(bx + ox, H_CURB + 0.22, bz, 0.08, 0.44, 0.48, colIronDark, { groundY: H_CURB });
        mi.addBox(bx + ox, H_CURB + 0.62, bz - 0.22, 0.08, 0.42, 0.07, colIronDark, { groundY: H_CURB });
      }
      for (let s = 0; s < 3; s++) {
        mw.addBox(bx, H_CURB + 0.46, bz - 0.14 + s * 0.14, 1.85, 0.045, 0.10, colTerra, { groundY: H_CURB });
      }
      for (let s = 0; s < 2; s++) {
        mw.addBox(bx, H_CURB + 0.68 + s * 0.14, bz - 0.20, 1.85, 0.09, 0.045, colTerra, { groundY: H_CURB });
      }
    };

    for (const bx of [-9.0, 9.0]) {
      addBench(bx, 31.2);
    }
    addBench(-8.0, -34.2);
    addBench(8.0, -34.2);

    // Corner street-name sign post for Av. Pablo Neruda
    for (const [sx, sz] of [[-28.8, 34.4], [28.8, 34.4]]) {
      poolIron.get(40).addCylinder(sx, H_CURB, sz, 0.055, 0.048, 3.35, 8, colIronDark, { groundY: H_CURB });
      poolSign.get(24).addBox(sx, H_CURB + 3.05, sz, 1.15, 0.26, 0.05, colJade, { groundY: H_CURB });
      poolSign.get(24).addBox(sx, H_CURB + 2.75, sz, 0.05, 0.26, 1.05, colOrange, { groundY: H_CURB });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Build Root Node exactly ONCE with requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [];
  for (const p of entry.requiredParts) {
    if (p !== rootName && nodeMap.has(p)) childNames.push(p);
  }
  if (!childNames.includes("entrance_main") && nodeMap.has("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childNodeIndices = childNames.map((n) => nodeMap.get(n));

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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg,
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
        localZ: 29.0,
        widthM: 4.2,
        heightM: 4.2,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.id}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildC128();
