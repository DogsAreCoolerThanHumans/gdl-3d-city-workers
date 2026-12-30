#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C57
 * Real Vallarta Bloque Leonardo da Vinci Poniente (Zapopan, Jalisco)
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
const SHARD_ID = "C57";
const BUILDER_NAME = "build_C57.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Leonardo da Vinci";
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

/**
 * Adds a beveled curb strip along X or Z at Y in [0.0, 0.16].
 */
function addBeveledCurbStrip(pool, x0, z0, x1, z1, outDirX, outDirZ, rgba, curbW = 0.28) {
  const mb = pool.get(64);
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const segs = Math.max(2, Math.round(len / 6.0));
  const h = 0.16;
  const bevel = 0.045;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const ax = x0 + dx * t0;
    const az = z0 + dz * t0;
    const bx = x0 + dx * t1;
    const bz = z0 + dz * t1;
    const tone = shadeColor(rgba, i % 2 === 0 ? 1.0 : 0.94);

    // Outer lower vertical face (0 -> h-bevel)
    const o0b = [ax + outDirX * curbW, 0.0, az + outDirZ * curbW];
    const o1b = [bx + outDirX * curbW, 0.0, bz + outDirZ * curbW];
    const o1m = [bx + outDirX * curbW, h - bevel, bz + outDirZ * curbW];
    const o0m = [ax + outDirX * curbW, h - bevel, az + outDirZ * curbW];
    // Beveled chamfer face
    const i1t = [bx + outDirX * (curbW - bevel), h, bz + outDirZ * (curbW - bevel)];
    const i0t = [ax + outDirX * (curbW - bevel), h, az + outDirZ * (curbW - bevel)];
    // Top flat lip
    const b1t = [bx, h, bz];
    const b0t = [ax, h, az];

    mb.addFlatQuad(o0b, o1b, o1m, o0m, tone, { groundY: 0.0, aoStrength: 0.25 });
    mb.addFlatQuad(o0m, o1m, i1t, i0t, shadeColor(tone, 1.04), { groundY: 0.0, aoStrength: 0.20 });
    mb.addFlatQuad(i0t, i1t, b1t, b0t, shadeColor(tone, 1.02), { groundY: 0.0, aoStrength: 0.18 });
  }
}

/**
 * Adds a recessed window bay with outer cantera frame, bronze mullions, glazing, and sill.
 * facing: "+Z", "-Z", "+X", or "-X".
 */
function addRecessedWindow(pools, cx, y0, cz, w, h, facing, colors, opts = {}) {
  const { poolFrame, poolMetal, poolGlass, poolStone } = pools;
  const { colCantera, colSteelDark, colGlass, colTrim } = colors;
  const depth = opts.depth ?? 0.28;
  const hasBalcony = Boolean(opts.balcony);
  const balconyColor = opts.balconyColor ?? colSteelDark;
  const cy = y0 + h * 0.5;
  const fw = 0.11;

  const isZ = facing === "+Z" || facing === "-Z";
  const sign = facing === "+Z" || facing === "+X" ? 1 : -1;

  const mbS = poolStone.get(220);
  const mbF = poolFrame.get(200);
  const mbM = poolMetal.get(360);
  const mbG = poolGlass.get(64);

  if (isZ) {
    const fz = cz + sign * 0.02;
    const gz = cz - sign * (depth * 0.55);
    // Stone jambs, header, and projecting sill
    mbS.addBox(cx - w * 0.5 + fw * 0.5, cy, cz - sign * 0.06, fw, h, depth, colCantera, { groundY: 0.16 });
    mbS.addBox(cx + w * 0.5 - fw * 0.5, cy, cz - sign * 0.06, fw, h, depth, colCantera, { groundY: 0.16 });
    mbS.addBox(cx, y0 + h - fw * 0.5, cz - sign * 0.04, w + 0.14, fw * 1.25, depth + 0.10, colTrim, { groundY: 0.16 });
    mbS.addBox(cx, y0 + 0.05, cz + sign * 0.09, w + 0.22, 0.11, depth + 0.18, colTrim, { groundY: 0.16 });
    // Glazing recessed inside opening
    mbG.addBox(cx, cy, gz, w - fw * 1.8, h - fw * 1.8, 0.05, colGlass, { groundY: 0.16 });
    // Dark bronze perimeter sash + mullions
    mbF.addBox(cx, cy, gz + sign * 0.04, 0.055, h - fw * 1.8, 0.06, colSteelDark, { groundY: 0.16 });
    mbF.addBox(cx, y0 + h * 0.58, gz + sign * 0.04, w - fw * 1.8, 0.05, 0.06, colSteelDark, { groundY: 0.16 });
    mbF.addBox(cx, y0 + fw * 1.1, gz + sign * 0.04, w - fw * 1.8, 0.055, 0.06, colSteelDark, { groundY: 0.16 });
    mbF.addBox(cx, y0 + h - fw * 1.1, gz + sign * 0.04, w - fw * 1.8, 0.055, 0.06, colSteelDark, { groundY: 0.16 });

    if (hasBalcony) {
      const bd = opts.balconyDepth ?? 0.92;
      const bw = w + 0.42;
      const railH = 0.96;
      const bz = fz + sign * bd * 0.5;
      // Slab
      mbS.addBox(cx, y0 - 0.07, bz, bw, 0.14, bd, colTrim, { groundY: 0.16 });
      // Top & bottom wrought-iron rails
      const rEdgeZ = fz + sign * (bd - 0.05);
      mbM.addBox(cx, y0 + railH, rEdgeZ, bw, 0.05, 0.05, balconyColor, { groundY: 0.16 });
      mbM.addBox(cx, y0 + 0.08, rEdgeZ, bw, 0.04, 0.04, balconyColor, { groundY: 0.16 });
      // Side rails
      mbM.addBox(cx - bw * 0.5 + 0.03, y0 + railH, bz, 0.05, 0.05, bd, balconyColor, { groundY: 0.16 });
      mbM.addBox(cx + bw * 0.5 - 0.03, y0 + railH, bz, 0.05, 0.05, bd, balconyColor, { groundY: 0.16 });
      // Vertical balusters
      const numBal = Math.max(3, Math.round(bw / 0.52));
      for (let bi = 0; bi <= numBal; bi++) {
        const bx = cx - bw * 0.5 + 0.04 + (bi / numBal) * (bw - 0.08);
        mbM.addBox(bx, y0 + railH * 0.5, rEdgeZ, 0.028, railH, 0.028, balconyColor, { groundY: 0.16 });
      }
      // Decorative brackets beneath slab
      mbM.addBox(cx - bw * 0.36, y0 - 0.26, fz + sign * bd * 0.34, 0.09, 0.32, bd * 0.62, balconyColor, { groundY: 0.16 });
      mbM.addBox(cx + bw * 0.36, y0 - 0.26, fz + sign * bd * 0.34, 0.09, 0.32, bd * 0.62, balconyColor, { groundY: 0.16 });
    }
  } else {
    const gx = cx - sign * (depth * 0.55);
    mbS.addBox(cx - sign * 0.06, cy, cz - w * 0.5 + fw * 0.5, depth, h, fw, colCantera, { groundY: 0.16 });
    mbS.addBox(cx - sign * 0.06, cy, cz + w * 0.5 - fw * 0.5, depth, h, fw, colCantera, { groundY: 0.16 });
    mbS.addBox(cx - sign * 0.04, y0 + h - fw * 0.5, cz, depth + 0.10, fw * 1.25, w + 0.14, colTrim, { groundY: 0.16 });
    mbS.addBox(cx + sign * 0.09, y0 + 0.05, cz, depth + 0.18, 0.11, w + 0.22, colTrim, { groundY: 0.16 });
    mbG.addBox(gx, cy, cz, 0.05, h - fw * 1.8, w - fw * 1.8, colGlass, { groundY: 0.16 });
    mbF.addBox(gx + sign * 0.04, cy, cz, 0.06, h - fw * 1.8, 0.055, colSteelDark, { groundY: 0.16 });
    mbF.addBox(gx + sign * 0.04, y0 + h * 0.58, cz, 0.06, 0.05, w - fw * 1.8, colSteelDark, { groundY: 0.16 });
  }
}

/**
 * Adds a roof penthouse, tinaco cluster, solar water heater, skylight, and louvered HVAC unit.
 */
function addAzoteaEquipment(pools, vol, colors, idx) {
  const { poolDeck, poolWall, poolStone, poolMetal, poolGlass, poolTerra } = pools;
  const { colElastomeric, colTerra, colCantera, colIvory, colCharcoal, colJade, colParota, colAmber } = colors;
  const w = vol.x1 - vol.x0;
  const d = vol.z1 - vol.z0;
  const cx = (vol.x0 + vol.x1) * 0.5;
  const cz = (vol.z0 + vol.z1) * 0.5;
  const ry = 0.16 + vol.h;
  const ph = 0.96;

  // Slightly sloped elastomeric / terracotta roof deck
  addParametricPatch(
    poolDeck,
    6,
    6,
    (u, v) => {
      const px = vol.x0 + 0.28 + u * (w - 0.56);
      const pz = vol.z0 + 0.28 + v * (d - 0.56);
      const drainDip = 0.05 * Math.hypot(u - 0.5, v - 0.5);
      return [px, ry + 0.03 + drainDip, pz];
    },
    vol.whiteRoof ? colElastomeric : shadeColor(colTerra, 0.92),
    { groundY: ry, uvScaleU: 4, uvScaleV: 4 }
  );

  // Perimeter parapet walls + stone copings
  const mbW = poolWall.get(360);
  const mbS = poolStone.get(400);
  const pCol = vol.col;
  mbW.addBox(cx, ry + ph * 0.5, vol.z1 - 0.16, w, ph, 0.30, pCol, { groundY: ry });
  mbW.addBox(cx, ry + ph * 0.5, vol.z0 + 0.16, w, ph, 0.30, pCol, { groundY: ry });
  mbW.addBox(vol.x0 + 0.16, ry + ph * 0.5, cz, 0.30, ph, d, pCol, { groundY: ry });
  mbW.addBox(vol.x1 - 0.16, ry + ph * 0.5, cz, 0.30, ph, d, pCol, { groundY: ry });

  mbS.addBox(cx, ry + ph + 0.05, vol.z1 - 0.16, w + 0.10, 0.09, 0.40, colCantera, { groundY: ry });
  mbS.addBox(cx, ry + ph + 0.05, vol.z0 + 0.16, w + 0.10, 0.09, 0.40, colCantera, { groundY: ry });
  mbS.addBox(vol.x0 + 0.16, ry + ph + 0.05, cz, 0.40, 0.09, d + 0.10, colCantera, { groundY: ry });
  mbS.addBox(vol.x1 - 0.16, ry + ph + 0.05, cz, 0.40, 0.09, d + 0.10, colCantera, { groundY: ry });

  // Terracotta pitched eave visor along street-facing parapet
  const eaveZ = vol.frontZ > cz ? vol.z1 + 0.36 : vol.z0 - 0.36;
  poolTerra.get(360).addPitchedTileRoof(cx, ry + ph * 0.85, eaveZ, w * 0.96, 0.60, 1.35, colTerra, {
    groundY: ry,
    ribSpacing: 0.72,
  });

  // Stair access penthouse (caseta de escalera) on select volumes
  if (idx % 2 === 0) {
    mbW.addBox(cx - w * 0.25, ry + 1.10, cz - d * 0.18, 2.8, 2.15, 3.0, shadeColor(colIvory, 0.96), { groundY: ry });
    mbS.addBox(cx - w * 0.25, ry + 2.22, cz - d * 0.18, 3.05, 0.12, 3.25, colCantera, { groundY: ry });
    poolMetal.get(100).addBox(cx - w * 0.25, ry + 1.00, cz - d * 0.18 + 1.52, 0.92, 1.92, 0.08, colJade, { groundY: ry });
  }

  // Skylight dome/pyramid on stone curb
  const skX = cx + (idx % 2 === 0 ? w * 0.14 : -w * 0.12);
  const skZ = cz + 1.6;
  mbS.addBox(skX, ry + 0.24, skZ, 2.8, 0.38, 2.6, colCantera, { groundY: ry });
  poolGlass.get(320).addLathe(
    skX,
    ry + 0.43,
    skZ,
    [[1.65, 0.0], [1.10, 0.42], [0.45, 0.72], [0.0, 0.86]],
    4,
    colAmber,
    { phase: Math.PI * 0.25, groundY: ry + 0.40 }
  );

  // Solar water heater bank (tilted evacuated tubes + cylindrical thermal tank)
  const mbM = poolMetal.get(2400);
  const shX = cx + w * 0.22;
  const shZ = cz - d * 0.22;
  mbM.addBox(shX, ry + 0.55, shZ, 2.5, 0.08, 1.4, colCharcoal, { groundY: ry });
  for (let li = -1; li <= 1; li += 2) {
    mbM.addBox(shX + li * 1.05, ry + 0.28, shZ + 0.55, 0.08, 0.56, 0.08, colCharcoal, { groundY: ry });
    mbM.addBox(shX + li * 1.05, ry + 0.62, shZ - 0.55, 0.08, 1.24, 0.08, colCharcoal, { groundY: ry });
  }
  mbM.addCylinder(shX - 1.25, ry + 1.24, shZ - 0.52, 0.26, 0.26, 2.5, 10, colIvory, { groundY: ry + 0.8 });
  // Collector tubes
  for (let ti = 0; ti < 7; ti++) {
    const tx = shX - 1.02 + ti * 0.34;
    mbM.addTube(
      [
        [tx, ry + 0.34, shZ + 0.58],
        [tx, ry + 1.12, shZ - 0.48],
      ],
      0.044,
      5,
      colParota,
      { groundY: ry + 0.3 }
    );
  }

  // Tinaco water tank on elevated steel frame
  const tnX = cx - w * 0.26;
  const tnZ = cz + d * 0.22;
  mbM.addBox(tnX, ry + 0.45, tnZ, 1.22, 0.10, 1.22, colCharcoal, { groundY: ry });
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.52, 0.52]) {
      mbM.addBox(tnX + sx, ry + 0.22, tnZ + sz, 0.09, 0.44, 0.09, colCharcoal, { groundY: ry });
    }
  }
  mbS.addLathe(
    tnX,
    ry + 0.50,
    tnZ,
    [[0.52, 0.0], [0.56, 0.38], [0.52, 0.72], [0.56, 1.04], [0.24, 1.32], [0.0, 1.38]],
    16,
    idx % 2 === 0 ? colCharcoal : colCantera,
    { groundY: ry + 0.45 }
  );

  // Screened louvered HVAC condenser enclosure
  const hvX = cx + w * 0.02;
  const hvZ = cz - d * 0.30;
  mbM.addBox(hvX, ry + 0.54, hvZ, 2.0, 1.0, 1.25, colIvory, { groundY: ry });
  mbM.addRing(hvX - 0.45, ry + 1.05, hvZ, 0.18, 0.38, 0.06, 14, colCharcoal, { groundY: ry + 1.0 });
  mbM.addRing(hvX + 0.45, ry + 1.05, hvZ, 0.18, 0.38, 0.06, 14, colCharcoal, { groundY: ry + 1.0 });
  for (let lv = 0; lv < 4; lv++) {
    mbM.addBox(hvX, ry + 0.22 + lv * 0.22, hvZ + 0.65, 2.1, 0.06, 0.08, colJade, { groundY: ry });
  }
}

function buildC57() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C57_Real_Vallarta_Bloque_Leonardo_da_Vinci_Poniente");

  // Warm Zero-Blue Guadalajara / Real Vallarta PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Calle_Leonardo_da_Vinci", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matSidewalk = scene.addMaterial("Banqueta_Concreto_016m", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matTactile = scene.addMaterial("Piso_Tactil_Amarillo", {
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
  const matTerracotta = scene.addMaterial("Teja_Terracota_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Postes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Calido_Ambar", {
    baseColorFactor: [0.36, 0.30, 0.23, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.16],
    doubleSided: true,
  });

  // Palette (strictly Zero-Blue, seeded from WORK_QUEUE.json paletteHexes)
  const colCream = hexToLinear("#E8DEC8");
  const colCantera = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#342F2C");
  const colCobble = hexToLinear("#5C4C40");
  const colConcrete = hexToLinear("#CFC6B8");
  const colConcreteDark = hexToLinear("#B0A696");
  const colYellowTactile = hexToLinear("#D8A028");
  const colParota = hexToLinear("#7A5032");
  const colBronze = hexToLinear("#8C6239");
  const colSteelDark = hexToLinear("#2C2926");
  const colGlass = hexToLinear("#4A3D2E");
  const colFoliage = hexToLinear("#3D7A4E");
  const colPrimavera = hexToLinear("#E8AE32");
  const colJacaranda = hexToLinear("#9E6882"); // Warm dusty plum (R > B, zero cool blue)
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout bounds: X in [-34, +34] (68m), Z in [-46, +46] (92m)
  // Two stepped blocks framing a central 15m pedestrian/vehicular avenue (Z in [-7.5, +7.5])
  //   South Block Banqueta: X in [-30.5, +30.5], Z in [+7.5, +37.5] (Y = 0.16m)
  //   North Block Banqueta: X in [-30.5, +30.5], Z in [-37.5, -7.5] (Y = 0.16m)
  //   South Facade Block:   X in [-27.0, +27.0], Z in [+11.5, +33.0] -> +Z facade at Z = +33.0
  //   North Facade Block:   X in [-27.0, +27.0], Z in [-33.0, -11.5]
  //   entrance_main:        +Z facade centered at (0, +33.0), width 4.4m, height 4.6m, hollow depth 6.0m

  const southVolumes = [
    { x0: -27.0, x1: -16.5, z0: 11.5, z1: 32.2, h: 9.8, col: colCream, whiteRoof: true, frontZ: 32.2, floors: 3 },
    { x0: -16.5, x1: -6.2, z0: 11.5, z1: 32.6, h: 12.6, col: colCantera, whiteRoof: false, frontZ: 32.6, floors: 4 },
    { x0: -6.2, x1: 6.2, z0: 11.5, z1: 33.0, h: 14.8, col: colIvory, whiteRoof: true, frontZ: 33.0, floors: 5, hasPortal: true },
    { x0: 6.2, x1: 16.5, z0: 11.5, z1: 32.6, h: 12.2, col: colTerra, whiteRoof: false, frontZ: 32.6, floors: 4 },
    { x0: 16.5, x1: 27.0, z0: 11.5, z1: 32.2, h: 9.2, col: colCream, whiteRoof: true, frontZ: 32.2, floors: 3 },
  ];

  const northVolumes = [
    { x0: -27.0, x1: -16.2, z0: -32.4, z1: -11.5, h: 10.6, col: colCantera, whiteRoof: false, frontZ: -11.5, floors: 3 },
    { x0: -16.2, x1: -5.4, z0: -33.0, z1: -11.5, h: 14.6, col: colCream, whiteRoof: true, frontZ: -11.5, floors: 5 },
    { x0: -5.4, x1: 5.4, z0: -32.6, z1: -11.5, h: 12.8, col: colIvory, whiteRoof: false, frontZ: -11.5, floors: 4 },
    { x0: 5.4, x1: 16.2, z0: -33.0, z1: -11.5, h: 14.0, col: colTerra, whiteRoof: true, frontZ: -11.5, floors: 4 },
    { x0: 16.2, x1: 27.0, z0: -32.4, z1: -11.5, h: 9.2, col: colCantera, whiteRoof: false, frontZ: -11.5, floors: 3 },
  ];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadbed + Raised 0.16m Banquetas + Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c57_asphalt_roadbed");
    const poolWalk = createPrimPool(grp, matSidewalk, "c57_banqueta_slabs");
    const poolCurb = createPrimPool(grp, matSidewalk, "c57_beveled_curbs");
    const poolIron = createPrimPool(grp, matMetal, "c57_manholes_grates");

    // Continuous asphalt roadbed base resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned asphalt surface on +Z Calle Leonardo da Vinci (Z: 37.5..46.0)
    addParametricPatch(
      poolRoad,
      28,
      6,
      (u, v) => [-34.0 + u * 68.0, 0.016 + 0.022 * Math.sin(v * Math.PI), 37.5 + v * 8.5],
      (u, v) => (v < 0.14 || v > 0.88 ? colCobble : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 4 }
    );
    // Crowned asphalt surface on -Z lane (Z: -46.0..-37.5)
    addParametricPatch(
      poolRoad,
      28,
      6,
      (u, v) => [-34.0 + u * 68.0, 0.016 + 0.022 * Math.sin(v * Math.PI), -46.0 + v * 8.5],
      (u, v) => (v < 0.14 || v > 0.88 ? colCobble : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 4 }
    );
    // Crowned central East-West avenue (Z: -7.5..+7.5)
    addParametricPatch(
      poolRoad,
      28,
      8,
      (u, v) => [-34.0 + u * 68.0, 0.016 + 0.032 * Math.sin(v * Math.PI), -7.5 + v * 15.0],
      (u, v) => (v < 0.12 || v > 0.88 ? colCobble : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 6 }
    );

    // Painted crosswalk zebra stripes & lane dashes
    const mbStripe = poolWalk.get(1600);
    for (let sx = -26; sx <= 26; sx += 4.5) {
      mbStripe.addBox(sx, 0.036, 41.7, 2.2, 0.012, 0.18, colIvory, { groundY: 0.0 });
      mbStripe.addBox(sx, 0.036, -41.7, 2.2, 0.012, 0.18, colIvory, { groundY: 0.0 });
      mbStripe.addBox(sx, 0.044, 0.0, 2.4, 0.012, 0.20, colYellowTactile, { groundY: 0.0 });
    }
    for (const cx of [-28.5, 28.5]) {
      for (let sz = -6.0; sz <= 6.0; sz += 1.5) {
        mbStripe.addBox(cx, 0.042, sz, 3.2, 0.012, 0.62, colIvory, { groundY: 0.0 });
      }
      for (let sz = 38.2; sz <= 45.2; sz += 1.4) {
        mbStripe.addBox(cx, 0.038, sz, 2.8, 0.012, 0.58, colIvory, { groundY: 0.0 });
        mbStripe.addBox(cx, 0.038, -sz, 2.8, 0.012, 0.58, colIvory, { groundY: 0.0 });
      }
    }

    // Two continuous 0.16m raised concrete sidewalks (banquetas)
    for (const [zMin, zMax] of [[7.5, 37.5], [-37.5, -7.5]]) {
      const xMin = -30.5;
      const xMax = 30.5;
      const depth = zMax - zMin;
      const cz = (zMin + zMax) * 0.5;
      poolWalk.get(64).addBox(0, 0.08, cz, xMax - xMin, 0.16, depth, colConcrete, { groundY: 0.0, aoStrength: 0.24 });

      // Textured sidewalk scoring grid patch (top surface at Y = 0.162m)
      addParametricPatch(
        poolWalk,
        20,
        10,
        (u, v) => [xMin + 0.28 + u * (xMax - xMin - 0.56), 0.161, zMin + 0.28 + v * (depth - 0.56)],
        (u, v) => ((Math.floor(u * 20) + Math.floor(v * 10)) % 2 === 0 ? colConcrete : shadeColor(colConcrete, 0.94)),
        { groundY: 0.0, aoStrength: 0.18, uvScaleU: 12, uvScaleV: 6 }
      );

      // Beveled curb strips on all 4 edges
      addBeveledCurbStrip(poolCurb, xMin, zMax, xMax, zMax, 0, 1, colConcreteDark);
      addBeveledCurbStrip(poolCurb, xMin, zMin, xMax, zMin, 0, -1, colConcreteDark);
      addBeveledCurbStrip(poolCurb, xMax, zMin, xMax, zMax, 1, 0, colConcreteDark);
      addBeveledCurbStrip(poolCurb, xMin, zMin, xMin, zMax, -1, 0, colConcreteDark);
    }

    // Cast-iron manhole covers & curb storm grates
    const mbIron = poolIron.get(800);
    for (const [mx, mz] of [[-12, 0], [12, 0], [-14, 41.5], [14, 41.5], [-14, -41.5], [14, -41.5]]) {
      mbIron.addCylinder(mx, 0.036, mz, 0.42, 0.42, 0.018, 16, colCharcoal, { groundY: 0.0 });
    }
    for (const [gx, gz] of [[-24, 7.9], [24, 7.9], [-24, -7.9], [24, -7.9], [-10, 37.9], [10, 37.9]]) {
      mbIron.addBox(gx, 0.032, gz, 1.15, 0.016, 0.52, colSteelDark, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 corner ramps + yellow tactile dome strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matSidewalk, "c57_ramp_aprons");
    const poolTact = createPrimPool(grp, matTactile, "c57_tactile_domes");

    const corners = [
      { x: -28.5, z: 36.7, dirZ: 1 },
      { x: 28.5, z: 36.7, dirZ: 1 },
      { x: -28.5, z: 8.3, dirZ: -1 },
      { x: 28.5, z: 8.3, dirZ: -1 },
      { x: -28.5, z: -8.3, dirZ: 1 },
      { x: 28.5, z: -8.3, dirZ: 1 },
      { x: -28.5, z: -36.7, dirZ: -1 },
      { x: 28.5, z: -36.7, dirZ: -1 },
    ];

    for (const c of corners) {
      // Sloped concrete ramp from sidewalk (0.16m) down to asphalt (0.018m)
      addParametricPatch(
        poolConc,
        6,
        6,
        (u, v) => [
          c.x - 1.1 + u * 2.2,
          0.164 - v * 0.144,
          c.z - c.dirZ * 0.8 + c.dirZ * v * 1.9,
        ],
        colConcrete,
        { groundY: 0.0, aoStrength: 0.2 }
      );
      // Yellow tactile warning pad
      const mbT = poolTact.get(1600);
      const padZ = c.z + c.dirZ * 0.35;
      mbT.addBox(c.x, 0.095, padZ, 2.0, 0.024, 0.68, colYellowTactile, { groundY: 0.0 });
      // Array of truncated tactile domes
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -1; iz <= 1; iz += 2) {
          mbT.addCylinder(
            c.x + ix * 0.26,
            0.105,
            padZ + iz * 0.16,
            0.036,
            0.022,
            0.024,
            5,
            shadeColor(colYellowTactile, 1.06),
            { groundY: 0.0 }
          );
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 sloped vehicular aprons with bollard guards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matSidewalk, "c57_driveway_aprons");
    const poolMetal = createPrimPool(grp, matMetal, "c57_driveway_bollards");

    const driveways = [
      { x: -21.5, z: 36.2, dirZ: 1 },
      { x: 21.5, z: 36.2, dirZ: 1 },
      { x: -21.5, z: -36.2, dirZ: -1 },
      { x: 21.5, z: -36.2, dirZ: -1 },
      { x: -16.5, z: 8.8, dirZ: -1 },
      { x: 16.5, z: -8.8, dirZ: 1 },
    ];

    for (const d of driveways) {
      addParametricPatch(
        poolApron,
        10,
        8,
        (u, v) => {
          const px = d.x - 2.3 + u * 4.6;
          const pz = d.z - d.dirZ * 1.4 + d.dirZ * v * 2.9;
          const slopeY = 0.165 - v * 0.142;
          return [px, slopeY, pz];
        },
        (u) => (u < 0.14 || u > 0.86 ? colConcreteDark : shadeColor(colConcrete, 0.90)),
        { groundY: 0.0, aoStrength: 0.22 }
      );
      // Flared curb wing guards
      const mbA = poolApron.get(200);
      mbA.addBox(d.x - 2.45, 0.11, d.z, 0.28, 0.12, 2.8, colConcreteDark, { groundY: 0.0 });
      mbA.addBox(d.x + 2.45, 0.11, d.z, 0.28, 0.12, 2.8, colConcreteDark, { groundY: 0.0 });

      // Protective steel bollards flanking each driveway
      const mbM = poolMetal.get(240);
      for (const sx of [-2.75, 2.75]) {
        mbM.addCylinder(d.x + sx, 0.16, d.z + d.dirZ * 0.7, 0.09, 0.08, 0.82, 12, colCharcoal, { groundY: 0.16 });
        mbM.addCylinder(d.x + sx, 0.82, d.z + d.dirZ * 0.7, 0.092, 0.092, 0.08, 12, colAmber, { groundY: 0.16 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (18 sidewalk tree pits strictly off asphalt)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matSidewalk, "c57_stone_tree_pits");
    const poolGrate = createPrimPool(grp, matMetal, "c57_bronze_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c57_jacaranda_primavera_trees");

    // Strictly placed on the 0.16m banquetas, clear of entrance_main (X=0, Z=+33) and driveways (X=±21.5)
    const pits = [
      // South Block outer +Z sidewalk (Z = 35.4)
      [-13.5, 35.4], [-7.2, 35.4], [7.2, 35.4], [13.5, 35.4],
      // South Block inner +Z avenue sidewalk (Z = 9.6)
      [-25.0, 9.6], [-8.0, 9.6], [0.0, 9.6], [8.0, 9.6], [24.0, 9.6],
      // North Block inner -Z avenue sidewalk (Z = -9.6)
      [-24.0, -9.6], [-8.0, -9.6], [0.0, -9.6], [8.0, -9.6], [25.0, -9.6],
      // North Block outer -Z sidewalk (Z = -35.4)
      [-13.5, -35.4], [-6.5, -35.4], [6.5, -35.4], [13.5, -35.4],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz] = pits[i];
      poolPit.get(256).addRing(tx, 0.16, tz, 0.72, 1.06, 0.22, 16, colCantera, { groundY: 0.16 });
      poolGrate.get(256).addRing(tx, 0.168, tz, 0.26, 0.71, 0.024, 16, colBronze, { groundY: 0.16 });

      const canopyCol = i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colFoliage;
      poolTrees.get(4000).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.78,
        7.6 + (i % 3) * 0.9,
        colParota,
        canopyCol,
        {
          seed: 5700 + i * 37,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper to populate a facade volume (split cleanly when vol.hasPortal is true)
  const populateFacadeBlock = (grp, volumes, isSouth) => {
    const poolWall = createPrimPool(grp, matFacade, "c57_block_walls");
    const poolStone = createPrimPool(grp, matSidewalk, "c57_block_stone_trim");
    const poolFrame = createPrimPool(grp, matMetal, "c57_block_frames");
    const poolMetal = createPrimPool(grp, matMetal, "c57_block_balconies");
    const poolGlass = createPrimPool(grp, matGlass, "c57_block_glazing");
    const poolTerra = createPrimPool(grp, matTerracotta, "c57_block_terracotta");
    const pools = { poolFrame, poolMetal, poolGlass, poolStone };
    const winColors = { colCantera, colSteelDark, colGlass, colTrim: colIvory };

    for (let vi = 0; vi < volumes.length; vi++) {
      const vol = volumes[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const baseH = 0.16;
      const mbW = poolWall.get(1600);
      const mbS = poolStone.get(1200);

      if (vol.hasPortal) {
        // SPLIT central +Z front block around hollow entrance_main (X in [-2.2, +2.2], Y in [0.16, 4.76], Z in [27.0, 33.0])
        const pHalfW = 2.2;
        const pH = 4.6;
        const vestBackZ = 27.0;
        const frontW = (w * 0.5) - pHalfW;
        // Solid rear mass behind vestibule (Z: 11.5..27.0)
        mbW.addBox(cx, baseH + vol.h * 0.5, (vol.z0 + vestBackZ) * 0.5, w, vol.h, vestBackZ - vol.z0, vol.col, { groundY: baseH });
        // Left front wing flanking portal (X: x0..-2.2, Z: 27.0..33.0)
        mbW.addBox(vol.x0 + frontW * 0.5, baseH + vol.h * 0.5, (vestBackZ + vol.z1) * 0.5, frontW, vol.h, vol.z1 - vestBackZ, vol.col, { groundY: baseH });
        // Right front wing flanking portal (X: +2.2..x1, Z: 27.0..33.0)
        mbW.addBox(vol.x1 - frontW * 0.5, baseH + vol.h * 0.5, (vestBackZ + vol.z1) * 0.5, frontW, vol.h, vol.z1 - vestBackZ, vol.col, { groundY: baseH });
        // Upper lintel / tower stories above hollow portal (X: -2.2..+2.2, Y: 4.76..16.16, Z: 27.0..33.0)
        const upperH = vol.h - pH;
        mbW.addBox(cx, baseH + pH + upperH * 0.5, (vestBackZ + vol.z1) * 0.5, pHalfW * 2.0, upperH, vol.z1 - vestBackZ, vol.col, { groundY: baseH + pH });
      } else {
        mbW.addBox(cx, baseH + vol.h * 0.5, cz, w, vol.h, d, vol.col, { groundY: baseH });
      }

      // Ground-floor stone plinth band (interrupted around portal if hasPortal)
      if (vol.hasPortal) {
        const frontW = (w * 0.5) - 2.2;
        mbS.addBox(vol.x0 + frontW * 0.5, baseH + 0.55, vol.z1 + 0.04, frontW, 1.1, 0.14, colCantera, { groundY: baseH });
        mbS.addBox(vol.x1 - frontW * 0.5, baseH + 0.55, vol.z1 + 0.04, frontW, 1.1, 0.14, colCantera, { groundY: baseH });
        mbS.addBox(cx, baseH + 0.55, vol.z0 - 0.04, w, 1.1, 0.14, colCantera, { groundY: baseH });
      } else {
        mbS.addBox(cx, baseH + 0.55, vol.z1 + 0.04, w + 0.08, 1.1, 0.14, colCantera, { groundY: baseH });
        mbS.addBox(cx, baseH + 0.55, vol.z0 - 0.04, w + 0.08, 1.1, 0.14, colCantera, { groundY: baseH });
      }

      // Classical stringcourse / cornice molding at every story
      const storyH = vol.h / vol.floors;
      for (let fl = 1; fl <= vol.floors; fl++) {
        const fy = baseH + fl * storyH;
        const proj = fl === vol.floors ? 0.34 : 0.16;
        mbS.addCorniceProfile(cx, fy - 0.12, vol.z1, w + 0.12, proj, null, colCantera, {
          height: 0.24,
          groundY: baseH,
        });
        mbS.addCorniceProfile(cx, fy - 0.12, vol.z0, w + 0.12, proj, null, colCantera, {
          height: 0.24,
          yaw: Math.PI,
          groundY: baseH,
        });
      }

      // Ground-floor arched arcade bays on street-facing inner avenue
      const arcadeZ = isSouth ? vol.z0 - 0.32 : vol.z1 + 0.32;
      const bays = Math.max(2, Math.floor(w / 3.4));
      poolStone.get(1600).addArcadeRow(cx, baseH, arcadeZ, bays, w / bays, 3.8, 0.72, 0.54, colCantera, {
        segs: 8,
        groundY: baseH,
      });

      // Recessed windows + wrought-iron balconies on +Z and -Z faces
      const numCols = Math.max(2, Math.floor(w / 3.8));
      for (let fl = 0; fl < vol.floors; fl++) {
        const wy = baseH + fl * storyH + 0.95;
        const wh = Math.min(2.15, storyH - 1.25);
        for (let ci = 0; ci < numCols; ci++) {
          const wx = vol.x0 + ((ci + 0.5) / numCols) * w;
          // Skip central portal zone on ground floor of South central volume
          const skipFrontGround = vol.hasPortal && fl === 0 && Math.abs(wx) < 3.0;
          if (!skipFrontGround) {
            addRecessedWindow(pools, wx, wy, vol.z1, 1.55, wh, "+Z", winColors, {
              balcony: fl >= 1 && (ci + fl) % 2 === 0,
              balconyColor: fl % 2 === 0 ? colSteelDark : colJade,
            });
          }
          addRecessedWindow(pools, wx, wy, vol.z0, 1.55, wh, "-Z", winColors, {
            balcony: fl >= 1 && ci % 2 === 1,
            balconyColor: colSteelDark,
          });
        }
      }

      // Terracotta awning visor above ground-floor shopfronts (skip portal opening)
      if (!vol.hasPortal) {
        poolTerra.get(320).addPitchedTileRoof(cx, baseH + 3.65, isSouth ? vol.z1 + 0.55 : vol.z0 - 0.55, w * 0.90, 0.52, 1.15, colTerra, {
          groundY: baseH,
          ribSpacing: 0.78,
        });
      }

      // Side elevation recessed windows on outermost block ends
      if (vi === 0 || vi === volumes.length - 1) {
        const sideX = vi === 0 ? vol.x0 : vol.x1;
        const facing = vi === 0 ? "-X" : "+X";
        for (let fl = 1; fl < vol.floors; fl++) {
          const wy = baseH + fl * storyH + 0.95;
          for (let sz = vol.z0 + 4.0; sz <= vol.z1 - 4.0; sz += 4.5) {
            addRecessedWindow(pools, sideX, wy, sz, 1.5, 1.9, facing, winColors, { balcony: false });
          }
        }
      }
    }
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    populateFacadeBlock(grp, northVolumes, false);
    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    populateFacadeBlock(grp, southVolumes, true);
    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z facade at X=0, Z=+33.0)
  //    Width: 4.4m (>= 2.8m), Height: 4.6m (>= 3.4m), Hollow Depth: 6.0m (Z: 33.0 -> 27.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matSidewalk, "c57_portal_cantera");
    const poolMetal = createPrimPool(grp, matMetal, "c57_portal_bronze_marquee");
    const poolWood = createPrimPool(grp, matTerracotta, "c57_portal_parota");
    const poolGlass = createPrimPool(grp, matGlass, "c57_portal_transom");
    const poolOled = createPrimPool(grp, matOled, "c57_portal_amber_cove");

    const mbS = poolStone.get(1200);
    const mbM = poolMetal.get(1200);
    const mbW = poolWood.get(800);
    const mbG = poolGlass.get(300);
    const mbL = poolOled.get(300);

    // Sculpted cantera jamb pilasters flanking opening (completely clear between X=-2.2 and X=+2.2)
    for (const sx of [-2.42, 2.42]) {
      mbS.addBox(sx, 0.16 + 2.35, 33.18, 0.44, 4.70, 0.56, colCantera, { groundY: 0.16 });
      mbS.addBox(sx, 0.16 + 0.36, 33.24, 0.56, 0.72, 0.68, shadeColor(colCantera, 0.90), { groundY: 0.16 });
      mbS.addBox(sx, 0.16 + 4.58, 33.24, 0.58, 0.28, 0.72, colIvory, { groundY: 0.16 });
    }
    // Arch/lintel strictly above Y = 4.76m (portal height clear = 4.60m)
    mbS.addBox(0, 4.98, 33.18, 5.48, 0.44, 0.62, colIvory, { groundY: 0.16 });
    mbS.addBox(0, 5.26, 33.26, 5.80, 0.16, 0.78, colCantera, { groundY: 0.16 });

    // Projecting bronze & parota marquee canopy at Y = 4.88m
    mbM.addBox(0, 4.90, 34.45, 5.90, 0.18, 2.45, colBronze, { groundY: 0.16 });
    mbW.addBox(0, 4.79, 34.40, 5.50, 0.06, 2.20, colParota, { groundY: 0.16 });
    mbM.addTube([[-2.4, 4.88, 35.45], [-2.4, 6.20, 33.05]], 0.045, 8, colSteelDark, { groundY: 0.16 });
    mbM.addTube([[2.4, 4.88, 35.45], [2.4, 6.20, 33.05]], 0.045, 8, colSteelDark, { groundY: 0.16 });

    // Warm-amber marquee cove strip + backlit street address panel
    mbL.addBox(0, 4.75, 34.45, 4.80, 0.04, 0.18, colAmber, { groundY: 0.16 });
    mbL.addBox(0, 5.18, 35.69, 3.60, 0.24, 0.04, colOrange, { groundY: 0.16 });

    // Hollow walkable vestibule interior (Z: 33.0 -> 27.0, 6.0m deep, floor flush at Y = 0.16m)
    addParametricPatch(
      poolStone,
      8,
      10,
      (u, v) => [-2.2 + u * 4.4, 0.166, 27.0 + v * 6.0],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 10)) % 2 === 0 ? colIvory : colCantera),
      { groundY: 0.16, aoStrength: 0.14 }
    );
    // Vestibule side paneled walls
    mbW.addBox(-2.14, 2.46, 30.0, 0.12, 4.60, 6.0, colParota, { groundY: 0.16 });
    mbW.addBox(2.14, 2.46, 30.0, 0.12, 4.60, 6.0, colParota, { groundY: 0.16 });
    // Coffered vestibule ceiling at Y = 4.76m
    mbS.addBox(0, 4.72, 30.0, 4.40, 0.12, 6.0, colIvory, { groundY: 0.16 });
    for (const ribZ of [28.5, 30.0, 31.5]) {
      mbW.addBox(0, 4.62, ribZ, 4.28, 0.12, 0.18, colParota, { groundY: 0.16 });
    }
    mbL.addBox(0, 4.63, 30.0, 0.28, 0.05, 4.80, colAmber, { groundY: 0.16 });

    // Inner glass lobby partition at Z = 27.05m (end of 6.0m hollow vestibule)
    mbG.addBox(0, 2.46, 27.06, 4.20, 4.50, 0.06, colGlass, { groundY: 0.16 });
    mbM.addBox(0, 2.46, 27.10, 0.10, 4.50, 0.10, colBronze, { groundY: 0.16 });
    mbM.addBox(0, 3.30, 27.10, 4.20, 0.10, 0.10, colBronze, { groundY: 0.16 });
    mbM.addBox(-0.22, 1.35, 27.18, 0.05, 0.62, 0.08, colAmber, { groundY: 0.16 });
    mbM.addBox(0.22, 1.35, 27.18, 0.05, 0.62, 0.08, colAmber, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Roofs, Parapets, Skylights, Solar, HVAC, Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const pools = {
      poolDeck: createPrimPool(grp, matSidewalk, "c57_azotea_decks"),
      poolWall: createPrimPool(grp, matFacade, "c57_azotea_parapets"),
      poolStone: createPrimPool(grp, matSidewalk, "c57_azotea_copings"),
      poolMetal: createPrimPool(grp, matMetal, "c57_azotea_solar_hvac_tinaco"),
      poolGlass: createPrimPool(grp, matGlass, "c57_azotea_skylights"),
      poolTerra: createPrimPool(grp, matTerracotta, "c57_azotea_terracotta_eaves"),
    };
    const azColors = {
      colElastomeric: colIvory,
      colTerra,
      colCantera,
      colIvory,
      colCharcoal,
      colJade,
      colParota,
      colAmber,
    };

    const allVols = [...southVolumes, ...northVolumes];
    for (let i = 0; i < allVols.length; i++) {
      addAzoteaEquipment(pools, allVols[i], azColors, i);
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Lamps, Bollards, Benches, Bins, Street Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "c57_lamps_bollards_poles");
    const poolWood = createPrimPool(grp, matTerracotta, "c57_benches_wood");
    const poolOled = createPrimPool(grp, matOled, "c57_lamp_luminaires");
    const poolSign = createPrimPool(grp, matFacade, "c57_street_sign_plaques");

    const mbM = poolMetal.get(4000);
    const mbW = poolWood.get(1600);
    const mbL = poolOled.get(1200);
    const mbP = poolSign.get(600);

    // Streetlamps along outer +Z, inner ±Z avenue, and outer -Z sidewalks
    const lampPositions = [
      [-26, 36.8, -1], [-10, 36.8, -1], [10, 36.8, -1], [26, 36.8, -1],
      [-26, 8.2, 1], [-12, 8.2, 1], [12, 8.2, 1], [26, 8.2, 1],
      [-26, -8.2, -1], [-12, -8.2, -1], [12, -8.2, -1], [26, -8.2, -1],
      [-26, -36.8, 1], [-10, -36.8, 1], [10, -36.8, 1], [26, -36.8, 1],
    ];

    for (const [lx, lz, armDir] of lampPositions) {
      // Base pedestal + fluted shaft + curved mast arm
      mbM.addCylinder(lx, 0.16, lz, 0.17, 0.12, 0.65, 10, colCharcoal, { groundY: 0.16 });
      mbM.addCylinder(lx, 0.81, lz, 0.085, 0.055, 5.4, 10, colJade, { groundY: 0.16 });
      mbM.addTube(
        [
          [lx, 6.18, lz],
          [lx, 6.55, lz - armDir * 0.45],
          [lx, 6.62, lz - armDir * 1.15],
        ],
        0.042,
        8,
        colJade,
        { groundY: 0.16 }
      );
      // Warm-amber luminaire head
      mbM.addBox(lx, 6.58, lz - armDir * 1.20, 0.34, 0.10, 0.52, colCharcoal, { groundY: 0.16 });
      mbL.addBox(lx, 6.52, lz - armDir * 1.20, 0.26, 0.04, 0.42, colAmber, { groundY: 0.16 });
    }

    // Pedestrian safety bollards flanking main plaza & entrance_main
    const bollardXs = [-5.0, -3.5, 3.5, 5.0, -16.0, 16.0];
    for (const bx of bollardXs) {
      for (const bz of [36.2, 8.6, -8.6]) {
        mbM.addCylinder(bx, 0.16, bz, 0.085, 0.075, 0.88, 10, colCharcoal, { groundY: 0.16 });
        mbL.addCylinder(bx, 0.90, bz, 0.086, 0.086, 0.07, 10, colAmber, { groundY: 0.16 });
      }
    }

    // Parota wood & cast-iron sidewalk benches
    const benchSpots = [
      [-10.2, 34.8], [10.2, 34.8], [-4.0, 9.8], [4.0, 9.8], [-4.0, -9.8], [4.0, -9.8],
    ];
    for (const [bx, bz] of benchSpots) {
      // Cast-iron legs
      mbM.addBox(bx - 0.72, 0.40, bz, 0.08, 0.48, 0.52, colCharcoal, { groundY: 0.16 });
      mbM.addBox(bx + 0.72, 0.40, bz, 0.08, 0.48, 0.52, colCharcoal, { groundY: 0.16 });
      // Wooden slats (seat + backrest)
      for (let si = 0; si < 3; si++) {
        mbW.addBox(bx, 0.62, bz - 0.16 + si * 0.16, 1.78, 0.05, 0.12, colParota, { groundY: 0.16 });
      }
      mbW.addBox(bx, 0.88, bz - 0.24, 1.78, 0.14, 0.05, colParota, { groundY: 0.16 });
      mbW.addBox(bx, 1.04, bz - 0.26, 1.78, 0.14, 0.05, colParota, { groundY: 0.16 });
    }

    // Street name signage standards ("Calle Leonardo da Vinci")
    for (const [sx, sz] of [[-27.8, 36.4], [27.8, 36.4], [-27.8, 8.6], [27.8, -8.6]]) {
      mbM.addCylinder(sx, 0.16, sz, 0.05, 0.045, 3.15, 8, colCharcoal, { groundY: 0.16 });
      mbP.addBox(sx + 0.45, 3.10, sz, 1.15, 0.28, 0.05, colJade, { groundY: 0.16 });
      mbP.addBox(sx, 2.80, sz + 0.42, 0.05, 0.28, 1.05, colIvory, { groundY: 0.16 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble root node with every non-root requiredPart + entrance_main (no duplicate names!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootRequired.includes("entrance_main")
    ? nonRootRequired
    : [...nonRootRequired, "entrance_main"];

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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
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
        localZ: 33.0,
        widthM: 4.4,
        heightM: 4.6,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC57();
