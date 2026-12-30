#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C62
 * Real Vallarta Corredor Rafael Sanzio Acceso Galerias (Zapopan, Jalisco)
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
const SHARD_ID = "C62";
const BUILDER_NAME = "build_C62.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Rafael Sanzio";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s.id === id);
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
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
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

/**
 * Adds a raised 0.16m concrete sidewalk slab with beveled curbs on all 4 sides.
 */
function addBeveledBanqueta(poolConcrete, poolCurb, x0, x1, z0, z1, curbCol, slabCol) {
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const w = x1 - x0;
  const d = z1 - z0;
  const h = 0.16;
  const bev = 0.14;

  // Main raised core slab
  const mb = poolConcrete.get(128);
  mb.addBox(cx, h * 0.5, cz, w - bev * 2, h, d - bev * 2, slabCol, { groundY: 0.0 });

  // Beveled curb skirt along all 4 sides
  const mc = poolCurb.get(256);
  const topY = h;
  const botY = 0.0;
  const outer = [
    [x0, z1], [x1, z1], [x1, z0], [x0, z0],
  ];
  const inner = [
    [x0 + bev, z1 - bev], [x1 - bev, z1 - bev],
    [x1 - bev, z0 + bev], [x0 + bev, z0 + bev],
  ];
  for (let s = 0; s < 4; s++) {
    const n = (s + 1) % 4;
    // Sloped curb face
    mc.addFlatQuad(
      [outer[s][0], botY, outer[s][1]],
      [outer[n][0], botY, outer[n][1]],
      [inner[n][0], topY, inner[n][1]],
      [inner[s][0], topY, inner[s][1]],
      shadeColor(curbCol, 0.96),
      { groundY: 0.0 }
    );
  }
  // Subtle expansion-joint scoring lines across the concrete sidewalk top
  const nx = Math.max(4, Math.round(w / 4.0));
  const nz = Math.max(3, Math.round(d / 4.0));
  for (let i = 1; i < nx; i++) {
    const gx = x0 + (w * i) / nx;
    mc.addBox(gx, h + 0.004, cz, 0.04, 0.008, d - bev * 2.2, shadeColor(slabCol, 0.86), { groundY: h });
  }
  for (let j = 1; j < nz; j++) {
    const gz = z0 + (d * j) / nz;
    mc.addBox(cx, h + 0.004, gz, w - bev * 2.2, 0.008, 0.04, shadeColor(slabCol, 0.86), { groundY: h });
  }
}

/**
 * Adds a recessed window assembly mounted flush against a vertical wall face.
 * normalDir: "+Z", "-Z", "+X", or "-X"
 */
function addRecessedWindow(poolFrame, poolGlass, poolTrim, cx, cy, cz, w, h, normalDir, colFrame, colGlass, colTrim, opts = {}) {
  const depth = opts.depth ?? 0.22;
  const yaw =
    normalDir === "+Z" ? 0 :
    normalDir === "-Z" ? Math.PI :
    normalDir === "+X" ? -Math.PI * 0.5 :
    Math.PI * 0.5;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cos + lz * sin, cy + ly, cz - lx * sin + lz * cos];

  const mf = poolFrame.get(320);
  const mg = poolGlass.get(64);
  const mt = poolTrim.get(180);

  // Recessed warm glass pane
  const gPos = xf(0, 0, -depth * 0.35);
  mg.addBox(gPos[0], gPos[1], gPos[2], w - 0.16, h - 0.16, 0.04, colGlass, { yaw, groundY: 0.16 });

  // Outer perimeter jambs/mullions
  const fw = 0.09;
  const pTop = xf(0, h * 0.5 - fw * 0.5, 0);
  const pBot = xf(0, -h * 0.5 + fw * 0.5, 0);
  const pL = xf(-w * 0.5 + fw * 0.5, 0, 0);
  const pR = xf(w * 0.5 - fw * 0.5, 0, 0);
  mf.addBox(pTop[0], pTop[1], pTop[2], w, fw, depth, colFrame, { yaw, groundY: 0.16 });
  mf.addBox(pBot[0], pBot[1], pBot[2], w, fw, depth, colFrame, { yaw, groundY: 0.16 });
  mf.addBox(pL[0], pL[1], pL[2], fw, h - fw * 2, depth, colFrame, { yaw, groundY: 0.16 });
  mf.addBox(pR[0], pR[1], pR[2], fw, h - fw * 2, depth, colFrame, { yaw, groundY: 0.16 });

  // Vertical & horizontal mullions
  const mV = xf(0, 0, -depth * 0.18);
  const mH = xf(0, h * 0.12, -depth * 0.18);
  mf.addBox(mV[0], mV[1], mV[2], 0.055, h - fw * 2, 0.08, colFrame, { yaw, groundY: 0.16 });
  mf.addBox(mH[0], mH[1], mH[2], w - fw * 2, 0.055, 0.08, colFrame, { yaw, groundY: 0.16 });

  // Proud stone sill & lintel
  const sPos = xf(0, -h * 0.5 - 0.06, 0.09);
  const lPos = xf(0, h * 0.5 + 0.07, 0.07);
  mt.addBox(sPos[0], sPos[1], sPos[2], w + 0.18, 0.12, 0.28, colTrim, { yaw, groundY: 0.16 });
  mt.addBox(lPos[0], lPos[1], lPos[2], w + 0.16, 0.14, 0.22, colTrim, { yaw, groundY: 0.16 });

  if (opts.balcony) {
    const bw = w + 0.36;
    const bd = 0.72;
    const slabPos = xf(0, -h * 0.5 - 0.10, bd * 0.5 + 0.02);
    mt.addBox(slabPos[0], slabPos[1], slabPos[2], bw, 0.14, bd, colTrim, { yaw, groundY: 0.16 });

    // Corbel brackets under balcony
    for (const sx of [-bw * 0.36, bw * 0.36]) {
      const bPos = xf(sx, -h * 0.5 - 0.26, 0.26);
      mt.addBox(bPos[0], bPos[1], bPos[2], 0.16, 0.22, 0.44, shadeColor(colTrim, 0.90), { yaw, groundY: 0.16 });
    }

    // Wrought-iron balustrade
    const railY = -h * 0.5 + 0.88;
    const frontRail = xf(0, railY, bd);
    mf.addBox(frontRail[0], frontRail[1], frontRail[2], bw, 0.055, 0.055, colFrame, { yaw, groundY: 0.16 });
    const midRail = xf(0, railY - 0.42, bd);
    mf.addBox(midRail[0], midRail[1], midRail[2], bw, 0.04, 0.04, colFrame, { yaw, groundY: 0.16 });
    for (const side of [-1, 1]) {
      const sideRail = xf(side * (bw * 0.5 - 0.025), railY, bd * 0.5);
      mf.addBox(sideRail[0], sideRail[1], sideRail[2], 0.05, 0.055, bd, colFrame, { yaw, groundY: 0.16 });
    }
    const nBars = Math.max(6, Math.round(bw / 0.22));
    for (let i = 0; i <= nBars; i++) {
      const lx = -bw * 0.5 + 0.06 + (i / nBars) * (bw - 0.12);
      const bp = xf(lx, -h * 0.5 + 0.44, bd);
      mf.addBox(bp[0], bp[1], bp[2], 0.028, 0.90, 0.028, colFrame, { yaw, groundY: 0.16 });
    }
  }
}

/**
 * Adds a sculpted rooftop equipment cluster (parapet walls, skylight, solar heater, HVAC, tinaco).
 */
function addAzoteaDetails(pools, vol, colWall, colTrim, colRoof, colDark, colMetal, colGlass, colAmber, colGreen, seedIdx) {
  const { poolDeck, poolWall, poolTrim, poolMetal, poolGlass, poolTile } = pools;
  const w = vol.x1 - vol.x0;
  const d = vol.z1 - vol.z0;
  const cx = (vol.x0 + vol.x1) * 0.5;
  const cz = (vol.z0 + vol.z1) * 0.5;
  const ry = 0.16 + vol.h;
  const ph = vol.parapetH ?? 0.95;

  // Elastomeric white or terracotta waterproofed deck with subtle drainage pitch
  addParametricPatch(
    poolDeck,
    12,
    12,
    (u, v) => [
      vol.x0 + 0.28 + u * (w - 0.56),
      ry + 0.03 + 0.05 * Math.hypot(u - 0.5, v - 0.5),
      vol.z0 + 0.28 + v * (d - 0.56),
    ],
    colRoof,
    { groundY: ry, uvScaleU: 6, uvScaleV: 6 }
  );

  // Perimeter parapet walls + coping caps
  const mw = poolWall.get(360);
  const mt = poolTrim.get(360);
  const pt = 0.26;
  mw.addBox(cx, ry + ph * 0.5, vol.z1 - pt * 0.5, w, ph, pt, colWall, { groundY: ry });
  mw.addBox(cx, ry + ph * 0.5, vol.z0 + pt * 0.5, w, ph, pt, colWall, { groundY: ry });
  mw.addBox(vol.x0 + pt * 0.5, ry + ph * 0.5, cz, pt, ph, d - pt * 2, colWall, { groundY: ry });
  mw.addBox(vol.x1 - pt * 0.5, ry + ph * 0.5, cz, pt, ph, d - pt * 2, colWall, { groundY: ry });

  mt.addBox(cx, ry + ph + 0.05, vol.z1 - pt * 0.5, w + 0.10, 0.10, pt + 0.12, colTrim, { groundY: ry });
  mt.addBox(cx, ry + ph + 0.05, vol.z0 + pt * 0.5, w + 0.10, 0.10, pt + 0.12, colTrim, { groundY: ry });
  mt.addBox(vol.x0 + pt * 0.5, ry + ph + 0.05, cz, pt + 0.12, 0.10, d + 0.10, colTrim, { groundY: ry });
  mt.addBox(vol.x1 - pt * 0.5, ry + ph + 0.05, cz, pt + 0.12, 0.10, d + 0.10, colTrim, { groundY: ry });

  // Pitched terracotta barrel-tile accent canopy on alternating volumes
  if (vol.tileRoof) {
    poolTile.get(4500).addPitchedTileRoof(
      cx,
      ry + 0.05,
      cz + d * 0.18,
      Math.min(w * 0.72, 8.2),
      1.35,
      Math.min(d * 0.44, 6.4),
      colRoof,
      { ridgeAlong: "x", overhang: 0.35, tilePitch: 0.48, maxCourses: 16, groundY: ry }
    );
  }

  // Pyramidal skylight with stone curb
  const skyX = cx - w * 0.14;
  const skyZ = cz - d * 0.10;
  mt.addBox(skyX, ry + 0.22, skyZ, 2.8, 0.42, 2.6, colTrim, { groundY: ry });
  poolGlass.get(160).addLathe(
    skyX,
    ry + 0.42,
    skyZ,
    [[1.65, 0], [0.95, 0.46], [0.0, 0.84]],
    4,
    colAmber,
    { phase: Math.PI * 0.25, groundY: ry + 0.4 }
  );

  // Solar thermal water heater + rack
  const mm = poolMetal.get(1600);
  const shX = cx + w * 0.22;
  const shZ = cz - d * 0.22;
  mm.addBox(shX, ry + 0.36, shZ, 2.2, 0.06, 1.5, colDark, { groundY: ry });
  mm.addBox(shX - 0.9, ry + 0.18, shZ - 0.6, 0.07, 0.36, 0.07, colDark, { groundY: ry });
  mm.addBox(shX + 0.9, ry + 0.18, shZ - 0.6, 0.07, 0.36, 0.07, colDark, { groundY: ry });
  mm.addBox(shX - 0.9, ry + 0.28, shZ + 0.6, 0.07, 0.56, 0.07, colDark, { groundY: ry });
  mm.addBox(shX + 0.9, ry + 0.28, shZ + 0.6, 0.07, 0.56, 0.07, colDark, { groundY: ry });
  // Tank cylinder on top
  mm.addCylinder(shX - 0.95, ry + 0.82, shZ + 0.55, 0.26, 0.26, 1.9, 10, colMetal, { groundY: ry });
  // Solar panel ribs
  addParametricPatch(
    poolMetal,
    6,
    3,
    (u, v) => [shX - 1.0 + u * 2.0, ry + 0.24 + v * 0.48, shZ - 0.65 + v * 1.25],
    (u) => (Math.floor(u * 6) % 2 === 0 ? colMetal : colDark),
    { groundY: ry, uvScaleU: 4, uvScaleV: 2 }
  );

  // Screened HVAC unit with fan ring
  const hx = cx - w * 0.24;
  const hz = cz + d * 0.24;
  mm.addBox(hx, ry + 0.52, hz, 1.9, 1.0, 1.35, colTrim, { groundY: ry });
  for (let l = 0; l < 4; l++) {
    mm.addBox(hx, ry + 0.20 + l * 0.20, hz + 0.69, 1.65, 0.08, 0.05, colDark, { groundY: ry });
  }
  mm.addRing(hx - 0.40, ry + 1.02, hz, 0.22, 0.40, 0.08, 12, colDark, { groundY: ry + 1.0 });
  mm.addRing(hx + 0.40, ry + 1.02, hz, 0.22, 0.40, 0.08, 12, colDark, { groundY: ry + 1.0 });

  // Ribbed tinaco water tank on raised plinth
  const tx = cx + w * 0.25;
  const tz = cz + d * 0.20;
  mm.addBox(tx, ry + 0.25, tz, 1.25, 0.50, 1.25, colDark, { groundY: ry });
  mm.addLathe(
    tx,
    ry + 0.50,
    tz,
    [[0.48, 0], [0.54, 0.35], [0.49, 0.68], [0.54, 1.02], [0.22, 1.32], [0.0, 1.38]],
    14,
    seedIdx % 2 === 0 ? colDark : colGreen,
    { groundY: ry + 0.5 }
  );
}

function buildC62() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C62_Real_Vallarta_Rafael_Sanzio_Corridor");

  // Warm Zero-Blue PBR Materials matching Real Vallarta / Av. Rafael Sanzio
  const matAsphalt = scene.addMaterial("Asfalto_Rafael_Sanzio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_016m", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matTactile = scene.addMaterial("Rampa_Tactil_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matFacade = scene.addMaterial("Fachadas_Real_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Bronce_Herreria_Urbana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.42, 0.34, 0.24, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminaria_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.16],
    doubleSided: true,
  });

  // Palette strictly derived from WORK_QUEUE.json + warm Zero-Blue accents
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colForest = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#363330");
  const colAsphaltLight = hexToLinear("#46423E");
  const colCurb = hexToLinear("#C9BFA9");
  const colTactile = hexToLinear("#E8A838");
  const colParota = hexToLinear("#754B2B");
  const colBronze = hexToLinear("#9A6B3E");
  const colIron = hexToLinear("#2E2A27");
  const colSoil = hexToLinear("#4A3828");
  const colFoliage = hexToLinear("#3D7A53");
  const colPrimavera = hexToLinear("#F0B43C");
  const colJacarandaWarm = hexToLinear("#A85B6B"); // Warm mauve-rose blossom (Zero-Blue safe)
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (+ Asphalt Corridor Base)
  //    Full parcel: X in [-34, +34] (68m), Z in [-46, +46] (92m)
  //    South Block Banqueta: X in [-28, +28], Z in [+5, +36]
  //    North Block Banqueta: X in [-28, +28], Z in [-37, -5]
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "rafael_sanzio_asphalt");
    const poolConcrete = createPrimPool(grp, matConcrete, "banqueta_slab_016m");
    const poolCurb = createPrimPool(grp, matConcrete, "banqueta_beveled_curb");

    // Strict Y = 0.0000m base roadway plate
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle crowned asphalt lanes along +Z Av. Rafael Sanzio (Z in [36, 46])
    addParametricPatch(
      poolRoad,
      48,
      10,
      (u, v) => [-34.0 + u * 68.0, 0.016 + 0.018 * Math.sin(v * Math.PI), 36.0 + v * 10.0],
      (u, v) => (v > 0.46 && v < 0.54 ? colAsphaltLight : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 4 }
    );

    // Central cobblestone-asphalt cross-access boulevard (Z in [-5, +5])
    addParametricPatch(
      poolRoad,
      44,
      10,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -5.0 + v * 10.0;
        const ripple = 0.014 * Math.abs(Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 6));
        return [x, 0.016 + ripple, z];
      },
      (u, v) => ((Math.floor(u * 28) + Math.floor(v * 8)) % 2 === 0 ? colAsphaltLight : colCharcoal),
      { groundY: 0.0, uvScaleU: 14, uvScaleV: 4 }
    );

    // Rear street crown (-Z in [-46, -37])
    addParametricPatch(
      poolRoad,
      36,
      8,
      (u, v) => [-34.0 + u * 68.0, 0.016 + 0.014 * Math.sin(v * Math.PI), -46.0 + v * 9.0],
      colAsphalt,
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 3 }
    );

    // Crosswalk zebra stripes across Av. Rafael Sanzio (+Z) and central boulevard
    const mMark = poolCurb.get(600);
    for (const cx of [-26.0, 0.0, 26.0]) {
      for (let s = 0; s < 7; s++) {
        mMark.addBox(cx - 2.4 + s * 0.8, 0.036, 41.0, 0.44, 0.014, 3.6, colWhite, { groundY: 0.0 });
      }
    }
    for (const cx of [-24.0, 24.0]) {
      for (let s = 0; s < 6; s++) {
        mMark.addBox(cx - 2.0 + s * 0.8, 0.032, 0.0, 0.42, 0.014, 3.4, colWhite, { groundY: 0.0 });
      }
    }
    // Dashed amber lane centerlines on Av. Rafael Sanzio
    for (let x = -30; x <= 30; x += 6) {
      mMark.addBox(x, 0.036, 41.0, 2.8, 0.012, 0.18, colTactile, { groundY: 0.0 });
    }

    // Two continuous 0.16m raised banquetas with beveled curbs
    addBeveledBanqueta(poolConcrete, poolCurb, -28.0, 28.0, 5.0, 36.0, colCurb, colCream);
    addBeveledBanqueta(poolConcrete, poolCurb, -28.0, 28.0, -37.0, -5.0, colCurb, colCream);

    nodeMap.set(
      "Sidewalk_Banqueta_016m_BeveledCurb",
      scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index })
    );
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 corner ramp pairs + truncated domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "ramp_apron_concrete");
    const poolTac = createPrimPool(grp, matTactile, "ramp_tactile_domes");

    const corners = [
      // Outer South corners (+Z)
      { x: -26.8, z: 35.1, sx: -1, sz: 1 },
      { x: 26.8, z: 35.1, sx: 1, sz: 1 },
      // Inner South corners (facing cross-avenue)
      { x: -26.8, z: 5.9, sx: -1, sz: -1 },
      { x: 26.8, z: 5.9, sx: 1, sz: -1 },
      // Inner North corners (facing cross-avenue)
      { x: -26.8, z: -5.9, sx: -1, sz: 1 },
      { x: 26.8, z: -5.9, sx: 1, sz: 1 },
      // Outer North corners (-Z)
      { x: -26.8, z: -36.1, sx: -1, sz: -1 },
      { x: 26.8, z: -36.1, sx: 1, sz: -1 },
    ];

    for (const c of corners) {
      const mr = poolRamp.get(120);
      const mt = poolTac.get(400);
      // Sloped concrete ramp pad descending toward the street
      const zOut = c.z + c.sz * 1.1;
      const zIn = c.z - c.sz * 0.9;
      mr.addFlatQuad(
        [c.x - 1.1, 0.02, zOut],
        [c.x + 1.1, 0.02, zOut],
        [c.x + 1.1, 0.165, zIn],
        [c.x - 1.1, 0.165, zIn],
        colSand,
        { groundY: 0.0 }
      );
      // High-visibility amber tactile strip + sculpted dome rows
      const stripZ = c.z + c.sz * 0.28;
      mt.addBox(c.x, 0.09, stripZ, 2.0, 0.05, 0.72, colTactile, { groundY: 0.0 });
      for (let ix = 0; ix < 8; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          const dx = c.x - 0.84 + ix * 0.24;
          const dz = stripZ - 0.22 + iz * 0.22;
          mt.addCylinder(dx, 0.115, dz, 0.042, 0.028, 0.024, 6, shadeColor(colTactile, 1.08), { groundY: 0.0 });
        }
      }
      // Flared curb cheek wings
      mr.addBox(c.x - 1.25, 0.09, c.z, 0.30, 0.14, 1.8, colCurb, { groundY: 0.0 });
      mr.addBox(c.x + 1.25, 0.09, c.z, 0.30, 0.14, 1.8, colCurb, { groundY: 0.0 });
    }

    nodeMap.set(
      "Wheelchair_Tactile_Corner_Ramps",
      scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index })
    );
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 recessed vehicular aprons + tire strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "driveway_apron_concrete");
    const poolEdge = createPrimPool(grp, matTactile, "driveway_edge_markers");

    const aprons = [
      { x: -16.5, z: 34.4, w: 5.2, dirZ: 1 },
      { x: 16.5, z: 34.4, w: 5.2, dirZ: 1 },
      { x: -15.0, z: 6.6, w: 4.8, dirZ: -1 },
      { x: 15.0, z: 6.6, w: 4.8, dirZ: -1 },
      { x: -16.0, z: -35.4, w: 5.0, dirZ: -1 },
      { x: 16.0, z: -35.4, w: 5.0, dirZ: -1 },
    ];

    for (const a of aprons) {
      const ma = poolApron.get(220);
      const me = poolEdge.get(80);
      const zFront = a.z + a.dirZ * 1.55;
      const zBack = a.z - a.dirZ * 1.55;
      // Recessed sloped concrete apron
      ma.addFlatQuad(
        [a.x - a.w * 0.5, 0.025, zFront],
        [a.x + a.w * 0.5, 0.025, zFront],
        [a.x + a.w * 0.5, 0.162, zBack],
        [a.x - a.w * 0.5, 0.162, zBack],
        shadeColor(colCharcoal, 1.18),
        { groundY: 0.0 }
      );
      // Left and right flared concrete side wedges
      for (const s of [-1, 1]) {
        ma.addBox(a.x + s * (a.w * 0.5 + 0.35), 0.088, a.z, 0.70, 0.15, 3.1, colCurb, { groundY: 0.0 });
        me.addBox(a.x + s * (a.w * 0.5 + 0.35), 0.168, a.z + a.dirZ * 1.15, 0.52, 0.02, 0.34, colTactile, { groundY: 0.16 });
      }
      // Subtle twin stone wheel runners
      for (const s of [-1.1, 1.1]) {
        ma.addBox(a.x + s, 0.095, a.z, 0.58, 0.04, 2.8, colSand, { groundY: 0.0 });
      }
    }

    nodeMap.set(
      "Recessed_Driveway_Aprons",
      scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index })
    );
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (Strictly on 0.16m Banquetas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matConcrete, "treepit_cantera_curb");
    const poolGrate = createPrimPool(grp, matMetal, "treepit_bronze_grate");
    const poolTrees = createPrimPool(grp, matBotanical, "jacaranda_primavera_canopies");

    // All pits strictly inside South (Z in [5.5..35.0]) or North (Z in [-36.0..-5.5]) banquetas
    const pits = [
      // South +Z promenade (Av. Rafael Sanzio frontage — clear of entrance_main X in [-3.5..3.5] and aprons ±16.5)
      [-23.5, 33.6, "primavera"],
      [-9.2, 33.6, "jacaranda"],
      [9.2, 33.6, "primavera"],
      [23.5, 33.6, "jacaranda"],
      // South cross-avenue edge
      [-22.5, 7.2, "foliage"],
      [-6.8, 7.2, "primavera"],
      [6.8, 7.2, "jacaranda"],
      [22.5, 7.2, "foliage"],
      // North cross-avenue edge
      [-21.5, -7.2, "jacaranda"],
      [-7.2, -7.2, "primavera"],
      [7.2, -7.2, "foliage"],
      [21.5, -7.2, "primavera"],
      // North rear banqueta (-Z)
      [-23.5, -34.6, "foliage"],
      [-8.5, -34.6, "jacaranda"],
      [8.5, -34.6, "primavera"],
      [23.5, -34.6, "foliage"],
      // Side banqueta accents
      [-26.2, 20.5, "primavera"],
      [26.2, 20.5, "jacaranda"],
      [-26.2, -21.0, "jacaranda"],
      [26.2, -21.0, "primavera"],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [px, pz, kind] = pits[i];
      const mc = poolCurb.get(220);
      const mg = poolGrate.get(180);

      // Raised cantera pit border ring & recessed soil bed
      mc.addRing(px, 0.16, pz, 0.88, 1.18, 0.20, 12, colSand, { groundY: 0.16 });
      mc.addCylinder(px, 0.162, pz, 0.86, 0.86, 0.04, 12, colSoil, { groundY: 0.16 });
      mg.addRing(px, 0.195, pz, 0.34, 0.84, 0.025, 12, colBronze, { groundY: 0.16 });

      const canopyCol =
        kind === "primavera" ? colPrimavera :
        kind === "jacaranda" ? colJacarandaWarm :
        colFoliage;

      // Rich multi-bough canopy tree anchored strictly inside the off-asphalt pit
      poolTrees.get(4500).addTreeCluster(
        px,
        0.18,
        pz,
        1,
        0.4,
        7.8 + (i % 3) * 1.15,
        colParota,
        canopyCol,
        {
          seed: 6200 + i * 57,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set(
      "OffAsphalt_TreePits_Jacaranda_Primavera",
      scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index })
    );
  }

  // Stepped Building Volumes (heights from ground Y=0.16m, max <= 17.6m total)
  const southVols = [
    { x0: -23.6, x1: -12.0, z0: 11.2, z1: 30.8, h: 9.8, stories: 3, col: colCream, roofCol: colWhite, tileRoof: true },
    { x0: -12.0, x1: 12.0, z0: 10.6, z1: 31.0, h: 15.2, stories: 4, col: colWhite, roofCol: colTerra, hasPortal: true },
    { x0: 12.0, x1: 23.6, z0: 11.2, z1: 30.6, h: 12.4, stories: 3, col: colSand, roofCol: colWhite, tileRoof: false },
  ];

  const northVols = [
    { x0: -23.6, x1: -8.0, z0: -31.8, z1: -11.0, h: 13.0, stories: 4, col: colSand, roofCol: colTerra, tileRoof: true },
    { x0: -8.0, x1: 8.0, z0: -32.2, z1: -10.5, h: 16.0, stories: 5, col: colCream, roofCol: colWhite, tileRoof: false },
    { x0: 8.0, x1: 23.6, z0: -31.6, z1: -11.2, h: 9.4, stories: 3, col: colWhite, roofCol: colTerra, tileRoof: true },
  ];

  // Shared helper to dress stepped building block faces
  function buildSteppedBlock(grp, vols, isSouthBlock) {
    const poolWall = createPrimPool(grp, matFacade, isSouthBlock ? "south_walls" : "north_walls");
    const poolTrim = createPrimPool(grp, matConcrete, isSouthBlock ? "south_trim" : "north_trim");
    const poolMetal = createPrimPool(grp, matMetal, isSouthBlock ? "south_iron_bronze" : "north_iron_bronze");
    const poolGlass = createPrimPool(grp, matGlass, isSouthBlock ? "south_glass" : "north_glass");
    const poolAwning = createPrimPool(grp, matTerracotta, isSouthBlock ? "south_awnings" : "north_awnings");

    for (const v of vols) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const storyH = v.h / v.stories;

      if (v.hasPortal) {
        // Center flagship bay on South Block (+Z front at Z=31.0):
        // SPLIT ground floor cleanly around TRUE OPEN entrance_main portal:
        //   Opening X in [-2.2, +2.2] (4.4m wide >= 2.8m), Y in [0.16, 4.36] (4.2m high >= 3.4m)
        //   Hollow vestibule depth: Z = 31.0 back to Z = 25.0 (6.0m >= 4.8m)!
        const mw = poolWall.get(800);
        const portalHW = 2.2;
        const portalH = 4.2;
        const gfTopY = 0.16 + portalH;
        const vestZBack = 25.0;
        const vestDepth = v.z1 - vestZBack;

        // Upper massing above ground-floor portal (all stories above Y = 4.36)
        const upperH = v.h - portalH;
        mw.addBox(cx, gfTopY + upperH * 0.5, cz, w, upperH, d, v.col, { groundY: 0.16 });

        // Solid rear block behind the 6.0m hollow vestibule (Z in [v.z0, 25.0])
        const rearD = vestZBack - v.z0;
        mw.addBox(cx, 0.16 + portalH * 0.5, v.z0 + rearD * 0.5, w, portalH, rearD, v.col, { groundY: 0.16 });

        // Left & right ground-floor flanking wings beside the open portal (Z in [25.0, 31.0])
        const sideW = (w - portalHW * 2) * 0.5;
        mw.addBox(v.x0 + sideW * 0.5, 0.16 + portalH * 0.5, vestZBack + vestDepth * 0.5, sideW, portalH, vestDepth, v.col, { groundY: 0.16 });
        mw.addBox(v.x1 - sideW * 0.5, 0.16 + portalH * 0.5, vestZBack + vestDepth * 0.5, sideW, portalH, vestDepth, v.col, { groundY: 0.16 });

        // Ground-floor stone base wainscoting (split left/right of portal!)
        const mt = poolTrim.get(300);
        mt.addBox(v.x0 + sideW * 0.5, 0.16 + 0.55, v.z1 + 0.04, sideW, 1.1, 0.18, colSand, { groundY: 0.16 });
        mt.addBox(v.x1 - sideW * 0.5, 0.16 + 0.55, v.z1 + 0.04, sideW, 1.1, 0.18, colSand, { groundY: 0.16 });

        // Accent vertical pilasters framing the central flagship bay
        for (const px of [v.x0 + 0.45, -4.6, 4.6, v.x1 - 0.45]) {
          mt.addBox(px, 0.16 + v.h * 0.5, v.z1 + 0.12, 0.58, v.h, 0.30, colSand, { groundY: 0.16 });
        }
      } else {
        // Solid stepped volume massing
        const mw = poolWall.get(200);
        mw.addBox(cx, 0.16 + v.h * 0.5, cz, w, v.h, d, v.col, { groundY: 0.16 });

        // Ground-floor plinth base
        const mt = poolTrim.get(200);
        mt.addBox(cx, 0.16 + 0.52, cz, w + 0.14, 1.04, d + 0.14, colSand, { groundY: 0.16 });
      }

      // Continuous classical cornice molding at roofline
      poolTrim.get(600).addCorniceProfile(cx, 0.16 + v.h - 0.45, cz, w, 0.42, null, colSand, {
        wrapRect: [w, d],
        height: 0.48,
        groundY: 0.16,
      });

      // Ground-floor colonial/contemporary arched arcade on non-portal frontage
      const frontZ = isSouthBlock ? v.z1 : v.z1;
      const backZ = v.z0;
      if (!v.hasPortal) {
        const arcCount = Math.max(2, Math.floor(w / 3.6));
        const bayW = w / arcCount;
        poolTrim.get(2200).addArcadeRow(cx, 0.16, frontZ + 0.55, arcCount, bayW, 3.85, 0.65, 0.46, colSand, {
          segs: 10,
          keystone: true,
          groundY: 0.16,
        });
        // Fabric/terracotta/forest-green storefront awnings
        for (let b = 0; b < arcCount; b++) {
          const ax = v.x0 + (b + 0.5) * bayW;
          const aCol = b % 2 === 0 ? colForest : colTerra;
          poolAwning.get(80).addBox(ax, 3.55, frontZ + 1.05, bayW - 0.5, 0.18, 1.15, aCol, { groundY: 0.16 });
        }
      }

      // Upper-story recessed windows & wrought-iron balconies on +Z and -Z faces
      const winCount = Math.max(2, Math.floor(w / 3.8));
      const winStep = w / winCount;
      for (let st = 1; st < v.stories; st++) {
        const wy = 0.16 + (st + 0.5) * storyH;
        // Horizontal stringcourse band (skips ground floor so entrance_main is never crossed)
        poolTrim.get(240).addBox(cx, 0.16 + st * storyH, frontZ + 0.06, w + 0.12, 0.22, 0.20, colSand, { groundY: 0.16 });
        poolTrim.get(240).addBox(cx, 0.16 + st * storyH, backZ - 0.06, w + 0.12, 0.22, 0.20, colSand, { groundY: 0.16 });

        for (let i = 0; i < winCount; i++) {
          const wx = v.x0 + (i + 0.5) * winStep;
          const hasBalcony = st <= 2 && (i % 2 === 0);
          addRecessedWindow(
            poolMetal, poolGlass, poolTrim,
            wx, wy, frontZ + 0.06,
            1.75, 2.05, "+Z",
            colIron, colAmber, colSand,
            { balcony: hasBalcony }
          );
          addRecessedWindow(
            poolMetal, poolGlass, poolTrim,
            wx, wy, backZ - 0.06,
            1.65, 1.95, "-Z",
            colIron, colAmber, colSand,
            { balcony: st === 1 && (i % 2 === 1) }
          );
        }
      }

      // Side elevation recessed windows (+X and -X)
      const sideCount = Math.max(2, Math.floor(d / 5.2));
      const sideStep = d / sideCount;
      for (let st = 1; st < v.stories; st++) {
        const wy = 0.16 + (st + 0.5) * storyH;
        for (let j = 0; j < sideCount; j++) {
          const wz = v.z0 + (j + 0.5) * sideStep;
          if (v.x1 > 22.0) {
            addRecessedWindow(poolMetal, poolGlass, poolTrim, v.x1 + 0.06, wy, wz, 1.6, 1.9, "+X", colIron, colAmber, colSand, { balcony: false });
          }
          if (v.x0 < -22.0) {
            addRecessedWindow(poolMetal, poolGlass, poolTrim, v.x0 - 0.06, wy, wz, 1.6, 1.9, "-X", colIron, colAmber, colSand, { balcony: false });
          }
        }
      }
    }
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    buildSteppedBlock(grp, southVols, true);
    nodeMap.set(
      "South_Facade_Block_Stepped",
      scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index })
    );
  }

  // =========================================================================
  // 6. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    buildSteppedBlock(grp, northVols, false);
    nodeMap.set(
      "North_Facade_Block_Stepped",
      scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index })
    );
  }

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z facade at X=0, Z=31.0)
  //    Width: 4.4m (>= 2.8m), Height: 4.2m (>= 3.4m), Hollow depth: 6.0m (>= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "entrance_jambs_floor");
    const poolWood = createPrimPool(grp, matTerracotta, "entrance_parota_walls");
    const poolBronze = createPrimPool(grp, matMetal, "entrance_bronze_frame");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_glass_canopy");
    const poolOled = createPrimPool(grp, matWarmOled, "entrance_amber_oled");

    const ms = poolStone.get(600);
    const mw = poolWood.get(500);
    const mb = poolBronze.get(700);
    const mg = poolGlass.get(300);
    const mo = poolOled.get(200);

    const zFront = 31.0;
    const zBack = 25.0; // 6.0m hollow walkable depth
    const halfW = 2.2;  // 4.4m clear width
    const portalH = 4.2;

    // Walkable travertine threshold & interior vestibule floor slab at Y = 0.165m
    ms.addBox(0, 0.165, (zFront + zBack) * 0.5, 4.4, 0.03, 6.2, colWhite, { groundY: 0.16 });

    // Sculpted cantera outer jamb piers flanking the 4.4m opening (NEVER blocking X in [-2.2, +2.2])
    for (const s of [-1, 1]) {
      ms.addBox(s * (halfW + 0.34), 0.16 + portalH * 0.5, zFront + 0.14, 0.68, portalH, 0.48, colSand, { groundY: 0.16 });
      mb.addBox(s * (halfW + 0.04), 0.16 + portalH * 0.5, zFront + 0.02, 0.10, portalH, 0.28, colBronze, { groundY: 0.16 });
      // Parota wood-paneled interior side vestibule walls
      mw.addBox(s * (halfW - 0.06), 0.16 + portalH * 0.5, (zFront + zBack) * 0.5, 0.12, portalH - 0.1, 6.0, colParota, { groundY: 0.16 });
    }

    // Upper sculpted lintel/entablature above Y = 4.36m
    ms.addBox(0, 0.16 + portalH + 0.30, zFront + 0.18, 5.76, 0.60, 0.64, colSand, { groundY: 0.16 });
    mb.addBox(0, 0.16 + portalH + 0.02, zFront + 0.04, 4.5, 0.10, 0.32, colBronze, { groundY: 0.16 });

    // Deep cantilevered marquee canopy over the sidewalk
    const canY = 0.16 + portalH + 0.18;
    mb.addBox(0, canY, zFront + 1.55, 6.2, 0.22, 3.1, colIron, { groundY: 0.16 });
    mg.addBox(0, canY + 0.12, zFront + 1.55, 5.8, 0.06, 2.7, colAmber, { groundY: 0.16 });
    // Tension tie-rods anchoring marquee to facade
    for (const sx of [-2.4, 2.4]) {
      mb.addTube([[sx, canY + 0.12, zFront + 2.7], [sx, canY + 1.45, zFront + 0.10]], 0.045, 8, colBronze, { groundY: 0.16 });
    }

    // Warm-amber OLED soffit downlights under marquee & inside vestibule ceiling
    mw.addBox(0, 0.16 + portalH - 0.08, (zFront + zBack) * 0.5, 4.4, 0.16, 6.0, colCream, { groundY: 0.16 });
    for (const lx of [-1.2, 0, 1.2]) {
      mo.addCylinder(lx, canY - 0.13, zFront + 1.6, 0.12, 0.12, 0.03, 10, colAmber, { groundY: canY - 0.2 });
      mo.addCylinder(lx, 0.16 + portalH - 0.17, 28.2, 0.14, 0.14, 0.03, 10, colOrange, { groundY: 0.16 });
    }
    // Glowing warm amber fascia bar on canopy front edge
    mo.addBox(0, canY, zFront + 3.11, 5.6, 0.07, 0.04, colAmber, { groundY: canY });

    // Open double glass portal doors swung neatly flat against side vestibule walls (keeping center 100% open!)
    for (const s of [-1, 1]) {
      mg.addBox(s * (halfW - 0.18), 0.16 + 1.45, zFront - 1.15, 0.05, 2.9, 1.35, colAmber, { groundY: 0.16 });
      mb.addBox(s * (halfW - 0.18), 0.16 + 1.45, zFront - 1.82, 0.08, 2.9, 0.08, colBronze, { groundY: 0.16 });
    }

    // Interior rear lobby backdrop wall with warm forest-green feature panel & low planters
    mw.addBox(0, 0.16 + portalH * 0.5, zBack + 0.08, 4.3, portalH, 0.16, colForest, { groundY: 0.16 });
    mo.addBox(0, 0.16 + 2.55, zBack + 0.18, 2.6, 0.36, 0.04, colAmber, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const pools = {
      poolDeck: createPrimPool(grp, matConcrete, "azotea_elastomeric_deck"),
      poolWall: createPrimPool(grp, matFacade, "azotea_parapet_wall"),
      poolTrim: createPrimPool(grp, matConcrete, "azotea_coping_trim"),
      poolMetal: createPrimPool(grp, matMetal, "azotea_solar_hvac_tinaco"),
      poolGlass: createPrimPool(grp, matGlass, "azotea_skylight"),
      poolTile: createPrimPool(grp, matTerracotta, "azotea_barrel_tile"),
    };

    const allVols = [...southVols, ...northVols];
    for (let i = 0; i < allVols.length; i++) {
      addAzoteaDetails(
        pools,
        allVols[i],
        allVols[i].col,
        colSand,
        allVols[i].roofCol,
        colCharcoal,
        colBronze,
        colAmber,
        colAmber,
        colForest,
        i
      );
    }

    nodeMap.set(
      "Terracotta_White_Azoteas_Parapets",
      scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index })
    );
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Lamps, Bollards, Benches, Wayfinding)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "streetlamp_bollard_metal");
    const poolOled = createPrimPool(grp, matWarmOled, "streetlamp_amber_oled");
    const poolWood = createPrimPool(grp, matTerracotta, "benches_signage_wood");
    const poolStone = createPrimPool(grp, matConcrete, "bollard_bases");

    const lampPositions = [
      [-18.0, 34.8, -1], [0.0, 34.8, 0], [18.0, 34.8, 1],
      [-18.0, 5.8, -1], [0.0, 5.8, 0], [18.0, 5.8, 1],
      [-18.0, -5.8, -1], [0.0, -5.8, 0], [18.0, -5.8, 1],
      [-18.0, -35.8, -1], [0.0, -35.8, 0], [18.0, -35.8, 1],
    ];

    for (const [lx, lz] of lampPositions) {
      const mm = poolMetal.get(320);
      const mo = poolOled.get(160);
      // Tapered streetlamp base + shaft
      mm.addCylinder(lx, 0.16, lz, 0.22, 0.15, 0.72, 10, colIron, { groundY: 0.16 });
      mm.addCylinder(lx, 0.88, lz, 0.10, 0.065, 5.2, 8, colIron, { groundY: 0.16 });
      // Twin curved arm toward roadway
      const armDirZ = lz > 20 ? 1 : lz > 0 ? -1 : lz > -20 ? 1 : -1;
      mm.addTube(
        [[lx, 5.85, lz], [lx, 6.25, lz + armDirZ * 0.65], [lx, 6.18, lz + armDirZ * 1.15]],
        0.045,
        6,
        colBronze,
        { groundY: 0.16 }
      );
      mm.addBox(lx, 6.16, lz + armDirZ * 1.25, 0.42, 0.12, 0.68, colIron, { groundY: 0.16 });
      mo.addBox(lx, 6.08, lz + armDirZ * 1.25, 0.34, 0.04, 0.56, colAmber, { groundY: 0.16 });
    }

    // Pedestrian bollards flanking entrance_main and outer curbs
    const bollardXs = [-25.0, -21.0, -13.0, -5.5, -3.4, 3.4, 5.5, 13.0, 21.0, 25.0];
    for (const bx of bollardXs) {
      const ms = poolStone.get(120);
      const mm = poolMetal.get(120);
      const mo = poolOled.get(80);
      ms.addCylinder(bx, 0.16, 35.1, 0.16, 0.14, 0.14, 10, colSand, { groundY: 0.16 });
      mm.addCylinder(bx, 0.30, 35.1, 0.11, 0.095, 0.72, 10, colIron, { groundY: 0.16 });
      mo.addRing(bx, 0.90, 35.1, 0.08, 0.105, 0.06, 10, colOrange, { groundY: 0.16 });
    }

    // Urban wooden-slat benches along South promenade & central cross-avenue
    const benchSpots = [
      [-12.2, 32.6], [12.2, 32.6],
      [-12.2, 8.2], [12.2, 8.2],
      [-12.2, -8.2], [12.2, -8.2],
    ];
    for (const [bx, bz] of benchSpots) {
      const mw = poolWood.get(160);
      const mm = poolMetal.get(160);
      mm.addBox(bx - 0.8, 0.38, bz, 0.10, 0.44, 0.52, colIron, { groundY: 0.16 });
      mm.addBox(bx + 0.8, 0.38, bz, 0.10, 0.44, 0.52, colIron, { groundY: 0.16 });
      for (let s = 0; s < 3; s++) {
        mw.addBox(bx, 0.62, bz - 0.18 + s * 0.18, 2.0, 0.06, 0.13, colParota, { groundY: 0.16 });
      }
      mw.addBox(bx, 0.92, bz - 0.24, 2.0, 0.32, 0.06, colParota, { groundY: 0.16 });
    }

    // Wayfinding corridor totem signboards (Real Vallarta / Av. Rafael Sanzio / Acceso Galerías)
    const signSpots = [[-5.2, 33.8], [5.2, 33.8]];
    for (const [sx, sz] of signSpots) {
      const mm = poolMetal.get(180);
      const mw = poolWood.get(120);
      const mo = poolOled.get(100);
      mm.addBox(sx, 0.16 + 1.45, sz, 0.92, 2.9, 0.24, colIron, { groundY: 0.16 });
      mw.addBox(sx, 0.16 + 1.65, sz + 0.13, 0.78, 1.9, 0.04, colForest, { groundY: 0.16 });
      mo.addBox(sx, 0.16 + 2.42, sz + 0.155, 0.64, 0.22, 0.03, colAmber, { groundY: 0.16 });
    }

    nodeMap.set(
      "Streetlamps_Bollards_Signage",
      scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index })
    );
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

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
  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: 31.0,
      widthM: 4.4,
      heightM: 4.2,
      hollowDepthM: 6.0,
    },
  ];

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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC62();
