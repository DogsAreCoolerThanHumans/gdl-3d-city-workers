#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I22
 * Paseo Andares Nivel Gourmet y Terrazas (Blvd. Puerta de Hierro, Zapopan)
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
const SHARD_ID = "I22";
const BUILDER_NAME = "build_I22.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Blvd. Puerta de Hierro";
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
  const aoStr = opts.aoStrength ?? 0.32;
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
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.96;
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

function addCurvedRib(pool, xSpan, zPos, ySpring, yCrown, ribW, ribD, segs, rgba, opts = {}) {
  const mb = pool.get((segs + 1) * 16);
  const hx = xSpan * 0.5;
  const hy = Math.max(0.2, yCrown - ySpring);
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = Math.PI * (1 - t0);
    const a1 = Math.PI * (1 - t1);
    const x0 = Math.cos(a0) * hx;
    const y0 = ySpring + Math.sin(a0) * hy;
    const x1 = Math.cos(a1) * hx;
    const y1 = ySpring + Math.sin(a1) * hy;
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const nx = -dy / len;
    const ny = dx / len;
    const hr = ribW * 0.5;
    const hd = ribD * 0.5;

    const p00F = [x0 - nx * hr, y0 - ny * hr, zPos + hd];
    const p10F = [x1 - nx * hr, y1 - ny * hr, zPos + hd];
    const p11F = [x1 + nx * hr, y1 + ny * hr, zPos + hd];
    const p01F = [x0 + nx * hr, y0 + ny * hr, zPos + hd];
    const p00B = [x0 - nx * hr, y0 - ny * hr, zPos - hd];
    const p10B = [x1 - nx * hr, y1 - ny * hr, zPos - hd];
    const p11B = [x1 + nx * hr, y1 + ny * hr, zPos - hd];
    const p01B = [x0 + nx * hr, y0 + ny * hr, zPos - hd];

    mb.addFlatQuad(p00F, p10F, p11F, p01F, rgba, opts); // +Z
    mb.addFlatQuad(p10B, p00B, p01B, p11B, rgba, opts); // -Z
    mb.addFlatQuad(p01F, p11F, p11B, p01B, shadeColor(rgba, 1.05), opts); // top extrados
    mb.addFlatQuad(p00B, p10B, p10F, p00F, shadeColor(rgba, 0.78), opts); // bottom intrados
    if (i === 0) {
      mb.addFlatQuad(p00B, p00F, p01F, p01B, rgba, opts);
    }
    if (i === segs - 1) {
      mb.addFlatQuad(p10F, p10B, p11B, p11F, rgba, opts);
    }
    // Keep lint quiet on unused center helpers if any
    void mx; void my;
  }
}

function addBeveledBench(poolStone, poolWood, poolSteel, cx, y0, cz, length, depth, yaw, colStone, colWood, colSteel) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cosY + lz * sinY, y0 + ly, cz - lx * sinY + lz * cosY];

  // Sculpted stone pedestal base
  const pBase = xf(0, 0.16, 0);
  poolStone.get(48).addBox(pBase[0], pBase[1], pBase[2], length * 0.88, 0.32, depth * 0.76, colStone, { yaw, groundY: y0 });
  // Recessed dark bronze shadow reveal plinth
  const pPlinth = xf(0, 0.04, 0);
  poolSteel.get(32).addBox(pPlinth[0], pPlinth[1], pPlinth[2], length * 0.82, 0.08, depth * 0.66, colSteel, { yaw, groundY: y0 });
  // Stone bolster rim
  const pRim = xf(0, 0.35, 0);
  poolStone.get(32).addBox(pRim[0], pRim[1], pRim[2], length, 0.08, depth, shadeColor(colStone, 1.04), { yaw, groundY: y0 });

  // Slatted parota timber seat planks
  const slatCount = 5;
  const slatW = (depth - 0.12) / slatCount;
  for (let s = 0; s < slatCount; s++) {
    const lz = -depth * 0.5 + 0.06 + (s + 0.5) * slatW;
    const sp = xf(0, 0.43, lz);
    const tone = 0.92 + 0.14 * ((s % 2) ? 0.8 : 0.2);
    poolWood.get(32).addBox(sp[0], sp[1], sp[2], length - 0.08, 0.055, slatW * 0.78, shadeColor(colWood, tone), { yaw, groundY: y0 });
  }
  // Brushed bronze armrest dividers at ends and midpoint
  for (const lx of [-length * 0.44, 0, length * 0.44]) {
    const ap = xf(lx, 0.53, 0);
    poolSteel.get(32).addBox(ap[0], ap[1], ap[2], 0.045, 0.18, depth * 0.82, colSteel, { yaw, groundY: y0 });
  }
}

function addBistroSet(poolStone, poolWood, poolSteel, cx, y0, cz, seed, colTable, colWood, colSteel) {
  // Cast-bronze weighted base + slender pedestal column
  poolSteel.get(96).addCylinder(cx, y0, cz, 0.28, 0.24, 0.04, 12, colSteel, { groundY: y0 });
  poolSteel.get(96).addCylinder(cx, y0 + 0.04, cz, 0.045, 0.038, 0.68, 10, colSteel, { groundY: y0 });
  // Travertine marble tabletop with brass edge band
  poolSteel.get(96).addCylinder(cx, y0 + 0.71, cz, 0.46, 0.46, 0.03, 14, shadeColor(colSteel, 1.35), { groundY: y0 });
  poolStone.get(96).addCylinder(cx, y0 + 0.725, cz, 0.45, 0.45, 0.035, 14, colTable, { groundY: y0 });

  // Two cafe chairs placed symmetrically around the table
  const baseAng = (seed * 1.13) % TAU;
  for (let c = 0; c < 2; c++) {
    const ang = baseAng + c * Math.PI;
    const dist = 0.72;
    const chX = cx + Math.cos(ang) * dist;
    const chZ = cz + Math.sin(ang) * dist;
    const yaw = -ang - Math.PI * 0.5;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const xf = (lx, ly, lz) => [chX + lx * cosY + lz * sinY, y0 + ly, chZ - lx * sinY + lz * cosY];

    // Four slender legs
    for (const lx of [-0.17, 0.17]) {
      for (const lz of [-0.17, 0.17]) {
        const lp = xf(lx, 0, lz);
        poolSteel.get(48).addCylinder(lp[0], lp[1], lp[2], 0.016, 0.013, 0.44, 6, colSteel, { groundY: y0 });
      }
    }
    // Contoured timber seat
    const sp = xf(0, 0.45, 0);
    poolWood.get(32).addBox(sp[0], sp[1], sp[2], 0.40, 0.04, 0.40, colWood, { yaw, groundY: y0 });
    // Curved backrest posts & slat
    for (const lx of [-0.16, 0.16]) {
      const bp = xf(lx, 0.63, -0.17);
      poolSteel.get(32).addBox(bp[0], bp[1], bp[2], 0.022, 0.34, 0.022, colSteel, { yaw, groundY: y0 });
    }
    const br = xf(0, 0.75, -0.165);
    poolWood.get(32).addBox(br[0], br[1], br[2], 0.38, 0.12, 0.032, shadeColor(colWood, 1.05), { yaw, groundY: y0 });
  }
}

function addGourmetKiosk(poolStone, poolWood, poolSteel, poolGlass, poolGlow, cx, y0, cz, facingSign, colStone, colSand, colWood, colSteel, colAmber) {
  // Gourmet artisan counter kiosk tucked inside the arcade bays (facingSign: +1 faces +X, -1 faces -X)
  const kLenZ = 4.6;
  const kDepX = 2.1;
  const f = facingSign;

  // Stone base plinth
  poolStone.get(48).addBox(cx, y0 + 0.08, cz, kDepX + 0.16, 0.16, kLenZ + 0.16, shadeColor(colSand, 0.88), { groundY: y0 });
  // Fluted parota timber counter front & solid side cheeks
  poolWood.get(48).addBox(cx, y0 + 0.58, cz, kDepX, 0.88, kLenZ, colWood, { groundY: y0 });
  const slatCount = 16;
  for (let i = 0; i < slatCount; i++) {
    const lz = cz - kLenZ * 0.46 + (i / (slatCount - 1)) * (kLenZ * 0.92);
    poolWood.get(32).addBox(cx + f * (kDepX * 0.5 + 0.02), y0 + 0.58, lz, 0.045, 0.84, 0.11, shadeColor(colWood, i % 2 === 0 ? 1.12 : 0.84), { groundY: y0 });
  }
  // Travertine marble countertop overhang
  poolStone.get(48).addBox(cx + f * 0.08, y0 + 1.06, cz, kDepX + 0.28, 0.09, kLenZ + 0.22, colStone, { groundY: y0 });
  // Under-counter warm amber LED toe-kick glow
  poolGlow.get(32).addBox(cx + f * (kDepX * 0.5 + 0.01), y0 + 0.17, cz, 0.04, 0.04, kLenZ - 0.16, colAmber, { groundY: y0 });

  // Pastry/gourmet display vitrine on front half
  poolGlass.get(48).addBox(cx + f * 0.48, y0 + 1.38, cz - 0.85, 0.58, 0.54, 1.8, [0.85, 0.78, 0.65, 1], { groundY: y0 });
  poolSteel.get(64).addBox(cx + f * 0.48, y0 + 1.66, cz - 0.85, 0.61, 0.03, 1.84, colSteel, { groundY: y0 });
  // Espresso / artisan display vessels on marble top
  poolSteel.get(64).addBox(cx + f * 0.18, y0 + 1.34, cz + 1.15, 0.48, 0.46, 0.72, colSteel, { groundY: y0 });
  poolStone.get(48).addCylinder(cx + f * 0.18, y0 + 1.11, cz + 0.2, 0.18, 0.16, 0.28, 10, shadeColor(colSand, 1.06), { groundY: y0 });
  poolStone.get(48).addCylinder(cx + f * 0.18, y0 + 1.11, cz + 1.9, 0.14, 0.12, 0.22, 10, shadeColor(colWood, 1.14), { groundY: y0 });

  // Back bar shelving column & slatted pergola canopy overhead
  poolWood.get(48).addBox(cx - f * (kDepX * 0.42), y0 + 1.85, cz, 0.34, 1.55, kLenZ - 0.3, shadeColor(colWood, 0.88), { groundY: y0 });
  for (const sy of [1.55, 2.05, 2.52]) {
    poolStone.get(32).addBox(cx - f * (kDepX * 0.3), y0 + sy, cz, 0.26, 0.04, kLenZ - 0.5, colStone, { groundY: y0 });
  }
  for (const lz of [-kLenZ * 0.45, kLenZ * 0.45]) {
    poolSteel.get(32).addBox(cx - f * (kDepX * 0.38), y0 + 2.0, cz + lz, 0.09, 3.85, 0.09, colSteel, { groundY: y0 });
  }
  // Canopy header fascia + warm amber cove strip
  poolSteel.get(32).addBox(cx, y0 + 3.92, cz, kDepX + 0.32, 0.18, kLenZ + 0.32, colSteel, { groundY: y0 });
  poolGlow.get(32).addBox(cx + f * 0.35, y0 + 3.81, cz, 0.14, 0.04, kLenZ - 0.3, colAmber, { groundY: y0 });
  for (let i = 0; i < 9; i++) {
    const lz = cz - kLenZ * 0.44 + (i / 8) * (kLenZ * 0.88);
    poolWood.get(32).addBox(cx + f * 0.12, y0 + 3.88, lz, kDepX + 0.18, 0.09, 0.09, colWood, { groundY: y0 });
  }
}

function addSculptedPlanter(poolStone, poolSteel, poolBotanical, poolGlow, cx, y0, cz, sizeX, sizeZ, height, addTree, seed, colStone, colSteel, colSoil, colBark, colLeaf, colAmber) {
  // Raised travertine planter with bronze coping ring & optional olive/ficus tree
  poolSteel.get(32).addBox(cx, y0 + 0.04, cz, sizeX - 0.14, 0.08, sizeZ - 0.14, colSteel, { groundY: y0 });
  poolStone.get(48).addBox(cx, y0 + height * 0.5 + 0.04, cz, sizeX, height, sizeZ, colStone, { groundY: y0 });
  poolStone.get(48).addBox(cx, y0 + height + 0.07, cz, sizeX + 0.12, 0.07, sizeZ + 0.12, shadeColor(colStone, 1.06), { groundY: y0 });
  poolGlow.get(32).addBox(cx, y0 + 0.09, cz, sizeX - 0.04, 0.035, sizeZ - 0.04, colAmber, { groundY: y0 });
  // Soil bed
  poolStone.get(32).addBox(cx, y0 + height + 0.03, cz, sizeX - 0.22, 0.06, sizeZ - 0.22, colSoil, { groundY: y0 });

  if (addTree) {
    poolBotanical.get(1800).addTreeCluster(
      cx,
      y0 + height + 0.05,
      cz,
      1,
      0.0,
      3.8 + (seed % 3) * 0.35,
      colBark,
      colLeaf,
      { seed, trunkSegs: 7, canopyLatSegs: 5, canopyLonSegs: 8, groundY: y0 }
    );
  } else {
    // Sculpted low ornamental agave / boxwood mounds
    const count = Math.max(2, Math.round(Math.max(sizeX, sizeZ) / 0.85));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1) - 0.5);
      const bx = cx + (sizeX >= sizeZ ? t * (sizeX - 0.65) : 0);
      const bz = cz + (sizeZ > sizeX ? t * (sizeZ - 0.65) : 0);
      const r = 0.28 + ((i + seed) % 3) * 0.06;
      poolBotanical.get(120).addSphere(bx, y0 + height + r * 0.55, bz, r * 1.15, r * 0.72, r * 1.05, 5, 7, shadeColor(colLeaf, 0.88 + (i % 3) * 0.10), { groundY: y0 });
    }
  }
}

function buildI22() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I22_Paseo_Andares_Nivel_Gourmet_y_Terrazas");

  // Strictly Zero-Blue Warm Luxury Andares PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matLimestone = scene.addMaterial("Cantera_Caliza_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matParota = scene.addMaterial("Madera_Parota_Terrazas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matBronzeSteel = scene.addMaterial("Acero_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Templado_Ambar", {
    baseColorFactor: [0.42, 0.34, 0.25, 0.42],
    metallicFactor: 0.18,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Jade_Terrazas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAmberCove = scene.addMaterial("Cove_LED_Ambar_Calido", {
    baseColorFactor: [1.0, 0.84, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.56, 0.16],
    doubleSided: true,
  });

  // Palette strictly matching WORK_QUEUE.json paletteHexes + warm accents (ZERO blue/cyan)
  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colParota = hexToLinear("#8C6D4F");
  const colParotaDark = hexToLinear("#634932");
  const colBronze = hexToLinear("#383430");
  const colBrass = hexToLinear("#B07D45");
  const colAmber = hexToLinear("#D8914E");
  const colAmberBright = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colLeafWarm = hexToLinear("#3F7D56");
  const colSoil = hexToLinear("#4A3A2E");
  const colTactile = hexToLinear("#D8A63E");
  const colGlassTint = hexToLinear("#D8C9B0");

  // Dimensions verbatim: widthX = 44 (X: -22..+22), heightY = 14 (Y: 0..14), depthZ = 38 (Z: -19..+19)
  const W_HALF = 22.0;
  const D_HALF = 19.0;
  const WALL_X = 21.4;
  const FRONT_Z = 14.5;   // +Z main facade facing Blvd. Puerta de Hierro
  const BACK_Z = -17.5;   // -Z rear terrace facade
  const MEZZ_Y = 5.2;
  const WALL_TOP_Y = 11.4;
  const ATRIUM_X = 10.5;
  const PORTAL_W_HALF = 3.2; // 6.4m wide hollow main portal (>= 2.8m)
  const PORTAL_H = 5.4;      // 5.4m high hollow main portal (>= 3.4m)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (Strict minY = 0.0000, clear 2.8m+ corridor at Y~0.0, 0.16m exterior curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolFloor = createPrimPool(grp, matTravertine, "floor_travertine");
    const poolCurb = createPrimPool(grp, matLimestone, "floor_curbs");
    const poolInlay = createPrimPool(grp, matBronzeSteel, "floor_bronze_inlay");
    const poolAmber = createPrimPool(grp, matAmberCove, "floor_tactile_accent");

    // Full structural base slab resting strictly at Y = 0.0000..0.0600 m
    poolFloor.get(48).addBox(0, 0.03, 0, 44.0, 0.06, 38.0, shadeColor(colSand, 0.88), { groundY: 0.0 });

    // Subtle travertine tile grid across the main walkable interior floor (Z: -17.5..+14.5)
    addParametricPatch(
      poolFloor,
      48,
      36,
      (u, v) => {
        const x = -WALL_X + u * (WALL_X * 2);
        const z = BACK_Z + v * (FRONT_Z - BACK_Z);
        // Subtle 4mm chamfer joint texture on tile modules
        const gx = Math.abs(Math.sin(x * Math.PI * 0.5));
        const gz = Math.abs(Math.sin(z * Math.PI * 0.5));
        const h = 0.062 + 0.004 * (gx > 0.06 && gz > 0.06 ? 1 : 0);
        return [x, h, z];
      },
      (u, v) => {
        const x = -WALL_X + u * (WALL_X * 2);
        const z = BACK_Z + v * (FRONT_Z - BACK_Z);
        const isCenterAxis = Math.abs(x) < 3.0;
        const checker = ((Math.floor((x + 22) / 2.0) + Math.floor((z + 18) / 2.0)) & 1) === 0;
        if (isCenterAxis) return shadeColor(colIvory, checker ? 1.03 : 0.97);
        return shadeColor(colSand, checker ? 1.02 : 0.95);
      },
      { groundY: 0.0, aoStrength: 0.14, uvScaleU: 12, uvScaleV: 10 }
    );

    // Brushed bronze inlaid promenade guide strips framing the 6m unobstructed central corridor
    for (const sx of [-3.05, 3.05]) {
      poolInlay.get(32).addBox(sx, 0.068, -1.5, 0.14, 0.014, 32.2, colBrass, { groundY: 0.0 });
    }
    for (let z = -15.0; z <= 13.0; z += 4.0) {
      poolInlay.get(32).addBox(0, 0.068, z, 6.0, 0.012, 0.09, shadeColor(colBronze, 1.15), { groundY: 0.0 });
    }

    // +Z Exterior 0.16m raised banqueta / promenade sidewalks flanking the flush central entry ramp
    for (const sign of [-1, 1]) {
      const cx = sign * 12.8;
      poolCurb.get(48).addBox(cx, 0.08, 16.75, 18.4, 0.16, 4.5, colSand, { groundY: 0.0 });
      // Beveled front curb nose along Blvd. Puerta de Hierro (Z = +19.0)
      poolCurb.get(48).addBox(cx, 0.08, 18.92, 18.4, 0.16, 0.16, shadeColor(colIvory, 0.94), { groundY: 0.0 });
      // Curb return along the wide flush entrance approach (X = ±3.6)
      poolCurb.get(48).addBox(sign * 3.68, 0.08, 16.75, 0.16, 0.16, 4.5, shadeColor(colIvory, 0.94), { groundY: 0.0 });
      // Yellow tactile warning curb strip near the corner ramp
      poolAmber.get(32).addBox(sign * 5.2, 0.164, 18.35, 2.2, 0.012, 0.42, colTactile, { groundY: 0.0 });
    }

    // Flush gentle accessible entry ramp from street level (Z=+19.0) to lobby threshold (Z=+14.5)
    poolFloor.get(48).addBox(0, 0.032, 16.75, 7.2, 0.064, 4.5, colIvory, { groundY: 0.0 });
    // Rear -Z outdoor terrace deck strip (Z: -19.0..-17.5)
    poolCurb.get(48).addBox(0, 0.04, -18.25, 44.0, 0.08, 1.5, shadeColor(colSand, 0.94), { groundY: 0.0 });

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({
      name: "Walkable_Floor_Slab_Y0",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN walkable portal on +Z facing Blvd. Puerta de Hierro)
  //    Width = 6.4m (X in [-3.2, +3.2]), Height = 5.4m (Y in [0, 5.4]), Hollow Depth = 6.5m (Z: 14.5 -> 8.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matTravertine, "ent_stone");
    const poolWood = createPrimPool(grp, matParota, "ent_wood");
    const poolSteel = createPrimPool(grp, matBronzeSteel, "ent_steel");
    const poolGlow = createPrimPool(grp, matAmberCove, "ent_glow");

    // Sculpted deep travertine portal jamb pilasters (strictly outside X = ±3.2 so opening is 100% clear)
    for (const sign of [-1, 1]) {
      const px = sign * 3.72;
      poolStone.get(48).addBox(px, 3.1, FRONT_Z, 1.04, 6.2, 1.65, colIvory, { groundY: 0.0 });
      poolStone.get(48).addBox(px, 0.35, FRONT_Z + 0.08, 1.18, 0.70, 1.82, colSand, { groundY: 0.0 });
      poolSteel.get(32).addBox(sign * 3.22, 2.75, FRONT_Z, 0.12, 5.5, 1.48, colBronze, { groundY: 0.0 });
      // Brass vertical reveal accent facing inward
      poolSteel.get(32).addBox(sign * 3.20, 2.75, FRONT_Z + 0.72, 0.07, 5.5, 0.08, colBrass, { groundY: 0.0 });
    }

    // Upper portal transom lintel strictly ABOVE Y = 5.4m
    poolStone.get(48).addBox(0, 5.88, FRONT_Z, 8.6, 0.96, 1.72, colIvory, { groundY: 0.0 });
    poolSteel.get(32).addBox(0, 5.42, FRONT_Z, 6.8, 0.12, 1.56, colBronze, { groundY: 0.0 });

    // Signature Paseo Andares cantilevered entrance marquee canopy projecting out to Z = +18.4
    poolSteel.get(48).addBox(0, 5.22, 16.55, 11.4, 0.28, 3.9, colBronze, { groundY: 0.0 });
    poolSteel.get(32).addBox(0, 5.38, 18.48, 11.5, 0.14, 0.14, colBrass, { groundY: 0.0 });
    // Warm amber fascia signage band & soffit cove strip
    poolGlow.get(32).addBox(0, 5.22, 18.52, 8.4, 0.11, 0.04, colAmberBright, { groundY: 0.0 });
    poolGlow.get(32).addBox(0, 5.06, 16.2, 6.2, 0.04, 0.18, colAmber, { groundY: 0.0 });
    // Parota wood acoustic louver slats under the canopy
    for (let i = 0; i < 15; i++) {
      const lx = -5.2 + i * (10.4 / 14);
      poolWood.get(32).addBox(lx, 5.05, 16.55, 0.12, 0.10, 3.55, colParota, { groundY: 0.0 });
    }
    // Diagonal steel tension tie rods anchoring marquee to upper facade piers
    for (const sign of [-1, 1]) {
      poolSteel.get(96).addTube(
        [[sign * 4.8, 5.34, 18.1], [sign * 4.8, 7.6, FRONT_Z + 0.35]],
        0.038,
        8,
        colBronze,
        { groundY: 0.0 }
      );
      poolSteel.get(96).addCylinder(sign * 4.8, 5.26, 18.1, 0.09, 0.09, 0.12, 10, colBrass, { groundY: 0.0 });
    }

    // Hollow walkable bronze-framed entrance vestibule threshold trim (Z: 14.5 -> 8.0)
    poolSteel.get(32).addBox(0, 0.068, FRONT_Z, 6.3, 0.016, 0.48, shadeColor(colBronze, 1.25), { groundY: 0.0 });
    for (const sign of [-1, 1]) {
      // Decorative flanking brass planters/bollards outside the clear walking lane (X = ±4.55)
      poolSteel.get(96).addCylinder(sign * 4.55, 0.16, 17.6, 0.11, 0.11, 0.92, 12, colBronze, { groundY: 0.0 });
      poolGlow.get(64).addCylinder(sign * 4.55, 0.96, 17.6, 0.115, 0.115, 0.08, 12, colAmberBright, { groundY: 0.0 });
      poolSteel.get(64).addCylinder(sign * 4.55, 1.04, 17.6, 0.12, 0.09, 0.05, 12, colBrass, { groundY: 0.0 });
    }

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals (Split front facade, open side & rear portals, recessed windows)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolStone = createPrimPool(grp, matLimestone, "wall_stone");
    const poolTrim = createPrimPool(grp, matTravertine, "wall_trim");
    const poolWood = createPrimPool(grp, matParota, "wall_wood");
    const poolSteel = createPrimPool(grp, matBronzeSteel, "wall_steel");
    const poolGlass = createPrimPool(grp, matWarmGlass, "wall_glass");

    // --- Front +Z Facade (Z = +14.5), STRICTLY SPLIT around entrance_main (X in [-3.2, +3.2], Y in [0, 5.4]) ---
    for (const sign of [-1, 1]) {
      const bayCenterX = sign * 12.6; // spans [3.8, 21.4]
      const bayW = 17.6;
      // Solid lower masonry plinth knee wall + upper spandrel wall
      poolStone.get(48).addBox(bayCenterX, 0.55, FRONT_Z, bayW, 1.1, 0.65, colSand, { groundY: 0.0 });
      poolStone.get(48).addBox(bayCenterX, 5.2, FRONT_Z, bayW, 0.85, 0.72, colIvory, { groundY: 0.0 });
      poolStone.get(48).addBox(bayCenterX, 10.6, FRONT_Z, bayW, 1.6, 0.72, colIvory, { groundY: 0.0 });

      // Vertical stone pilasters & recessed glazed window bays (ground + upper gallery)
      for (let i = 0; i <= 4; i++) {
        const px = sign * (4.1 + i * 4.25);
        poolTrim.get(48).addBox(px, WALL_TOP_Y * 0.5, FRONT_Z + 0.14, 0.78, WALL_TOP_Y, 0.88, colIvory, { groundY: 0.0 });
        if (i < 4) {
          const wx = sign * (4.1 + (i + 0.5) * 4.25);
          // Ground recessed warm glazing + mullions
          poolGlass.get(32).addBox(wx, 2.95, FRONT_Z - 0.08, 3.45, 3.7, 0.08, colGlassTint, { groundY: 0.0 });
          poolSteel.get(32).addBox(wx, 2.95, FRONT_Z, 0.08, 3.72, 0.16, colBronze, { groundY: 0.0 });
          poolSteel.get(32).addBox(wx, 4.78, FRONT_Z, 3.5, 0.10, 0.18, colBronze, { groundY: 0.0 });
          // Upper terrace recessed glazing + vertical parota timber sun-breaker fins
          poolGlass.get(32).addBox(wx, 7.72, FRONT_Z - 0.08, 3.45, 4.18, 0.08, colGlassTint, { groundY: 0.0 });
          for (let f = -2; f <= 2; f++) {
            poolWood.get(32).addBox(wx + f * 0.62, 7.72, FRONT_Z + 0.24, 0.09, 4.15, 0.34, colParota, { groundY: 0.0 });
          }
        }
      }
    }
    // Upper clerestory transom above entrance_main (Y in [6.36, 11.4] — never blocks portal!)
    poolGlass.get(32).addBox(0, 8.88, FRONT_Z - 0.10, PORTAL_W_HALF * 2 + 0.4, 5.0, 0.08, colGlassTint, { groundY: 0.0 });
    for (let f = -3; f <= 3; f++) {
      poolSteel.get(32).addBox(f * 0.96, 8.88, FRONT_Z + 0.08, 0.09, 5.05, 0.24, colBronze, { groundY: 0.0 });
    }
    poolTrim.get(32).addBox(0, 11.1, FRONT_Z, PORTAL_W_HALF * 2 + 2.2, 0.6, 0.85, colIvory, { groundY: 0.0 });

    // --- Rear -Z Terrace Wall (Z = -17.5) with wide central open portal (6.0m x 4.6m) ---
    for (const sign of [-1, 1]) {
      const bayCenterX = sign * 12.2;
      const bayW = 18.4;
      poolStone.get(48).addBox(bayCenterX, 0.55, BACK_Z, bayW, 1.1, 0.62, colSand, { groundY: 0.0 });
      poolStone.get(48).addBox(bayCenterX, 5.2, BACK_Z, bayW, 0.82, 0.68, colIvory, { groundY: 0.0 });
      poolStone.get(48).addBox(bayCenterX, 10.65, BACK_Z, bayW, 1.5, 0.68, colIvory, { groundY: 0.0 });
      for (let i = 0; i <= 4; i++) {
        const px = sign * (3.25 + i * 4.45);
        poolTrim.get(48).addBox(px, WALL_TOP_Y * 0.5, BACK_Z - 0.1, 0.72, WALL_TOP_Y, 0.82, colIvory, { groundY: 0.0 });
        if (i < 4) {
          const wx = sign * (3.25 + (i + 0.5) * 4.45);
          poolGlass.get(32).addBox(wx, 2.95, BACK_Z + 0.05, 3.65, 3.7, 0.08, colGlassTint, { groundY: 0.0 });
          poolGlass.get(32).addBox(wx, 7.72, BACK_Z + 0.05, 3.65, 4.18, 0.08, colGlassTint, { groundY: 0.0 });
          poolSteel.get(32).addBox(wx, 7.72, BACK_Z - 0.04, 0.09, 4.2, 0.18, colBronze, { groundY: 0.0 });
        }
      }
    }
    // Rear open portal transom strictly above Y = 4.6m
    poolStone.get(32).addBox(0, 5.2, BACK_Z, 6.8, 1.2, 0.72, colIvory, { groundY: 0.0 });
    poolGlass.get(32).addBox(0, 8.6, BACK_Z, 6.2, 5.6, 0.08, colGlassTint, { groundY: 0.0 });
    poolTrim.get(32).addBox(0, 11.1, BACK_Z, 7.2, 0.62, 0.84, colIvory, { groundY: 0.0 });

    // --- East (+X = +21.4) & West (-X = -21.4) Perimeter Walls with Open Side Portals (3.8m x 4.2m at Z = -1.5) ---
    for (const sign of [-1, 1]) {
      const wx = sign * WALL_X;
      // Split along Z around side portal Z in [-3.4, +0.4]
      for (const [zStart, zEnd] of [[BACK_Z, -3.4], [0.4, FRONT_Z]]) {
        const zMid = (zStart + zEnd) * 0.5;
        const zLen = zEnd - zStart;
        poolStone.get(48).addBox(wx, 0.55, zMid, 0.62, 1.1, zLen, colSand, { groundY: 0.0 });
        poolStone.get(48).addBox(wx, 5.2, zMid, 0.68, 0.82, zLen, colIvory, { groundY: 0.0 });
        poolStone.get(48).addBox(wx, 10.65, zMid, 0.68, 1.5, zLen, colIvory, { groundY: 0.0 });
        // Acoustic parota timber wall panels inside ground bays
        poolWood.get(48).addBox(wx - sign * 0.34, 2.95, zMid, 0.08, 3.65, zLen - 0.8, colParotaDark, { groundY: 0.0 });
        poolGlass.get(32).addBox(wx, 7.72, zMid, 0.08, 4.18, zLen - 0.6, colGlassTint, { groundY: 0.0 });
      }
      // Side portal header lintel strictly above Y = 4.2m
      poolStone.get(32).addBox(wx, 4.9, -1.5, 0.72, 1.4, 4.2, colIvory, { groundY: 0.0 });
      poolGlass.get(32).addBox(wx, 8.2, -1.5, 0.08, 5.2, 3.8, colGlassTint, { groundY: 0.0 });
      poolStone.get(32).addBox(wx, 11.1, -1.5, 0.72, 0.62, 4.4, colIvory, { groundY: 0.0 });
      // Exterior/interior piers along X wall
      for (let z = BACK_Z + 0.5; z <= FRONT_Z - 0.5; z += 4.6) {
        if (Math.abs(z - (-1.5)) < 1.5) continue;
        poolTrim.get(48).addBox(wx + sign * 0.12, WALL_TOP_Y * 0.5, z, 0.84, WALL_TOP_Y, 0.72, colIvory, { groundY: 0.0 });
      }
    }

    // Continuous Classical / Modernist Stepped Cornice Parapet around Perimeter Roofline
    poolTrim.get(160).addCorniceProfile(0, WALL_TOP_Y, -1.5, 43.2, 0.52, null, colIvory, {
      wrapRect: [43.2, 32.4],
      height: 0.62,
      groundY: 0.0,
    });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({
      name: "Perimeter_Walls_With_Open_Portals",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (Fluted limestone colonnade & double-height arcades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolStone = createPrimPool(grp, matTravertine, "col_stone");
    const poolArch = createPrimPool(grp, matLimestone, "col_arches");
    const poolBrass = createPrimPool(grp, matBronzeSteel, "col_brass");

    const colZList = [-13.5, -7.5, -1.5, 4.5, 10.5];
    for (const sign of [-1, 1]) {
      const cx = sign * ATRIUM_X;
      for (const cz of colZList) {
        // Stepped plinth base
        poolStone.get(48).addBox(cx, 0.24, cz, 1.18, 0.48, 1.18, colSand, { groundY: 0.0 });
        poolStone.get(48).addBox(cx, 0.54, cz, 0.98, 0.14, 0.98, shadeColor(colIvory, 0.96), { groundY: 0.0 });
        // Brass base collar ring
        poolBrass.get(64).addCylinder(cx, 0.61, cz, 0.44, 0.44, 0.08, 14, colBrass, { groundY: 0.0 });
        // Fluted double-height limestone shaft
        poolStone.get(240).addCylinder(cx, 0.69, cz, 0.40, 0.36, 9.75, 16, colIvory, {
          flutes: 10,
          fluteDepth: 0.075,
          rings: 2,
          groundY: 0.0,
        });
        // Mezzanine brass tie ring
        poolBrass.get(64).addCylinder(cx, MEZZ_Y - 0.18, cz, 0.43, 0.43, 0.10, 14, colBrass, { groundY: 0.0 });
        // Sculpted capital abacus
        poolStone.get(48).addBox(cx, 10.55, cz, 0.96, 0.22, 0.96, colSand, { groundY: 0.0 });
        poolStone.get(48).addBox(cx, 10.78, cz, 1.14, 0.24, 1.14, colIvory, { groundY: 0.0 });
      }

      // Continuous longitudinal Andares arcade arches spanning between columns (ground & upper levels)
      for (let i = 0; i < colZList.length - 1; i++) {
        const zMid = (colZList[i] + colZList[i + 1]) * 0.5;
        poolArch.get(360).addArch(cx, 1.85, zMid, 6.0, 3.35, 0.68, 0.44, 14, colIvory, {
          yaw: Math.PI * 0.5,
          spandrel: true,
          keystone: true,
          groundY: 0.0,
        });
        poolArch.get(360).addArch(cx, 6.8, zMid, 6.0, 3.9, 0.64, 0.42, 14, colSand, {
          yaw: Math.PI * 0.5,
          spandrel: true,
          keystone: true,
          groundY: 0.0,
        });
      }
    }

    // Transverse hero arches framing the central gourmet promenade (far overhead at Y = 7.4..11.2m)
    for (const tz of [-7.5, -1.5, 4.5]) {
      addCurvedRib(poolArch, ATRIUM_X * 2, tz, 8.2, 11.1, 0.56, 0.62, 18, colSand, { groundY: 0.0 });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({
      name: "Structural_Columns_And_Arches",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (U-shaped upper terrace mezzanine + twin open dog-leg stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matTravertine, "mezz_slab");
    const poolWood = createPrimPool(grp, matParota, "mezz_wood");
    const poolSteel = createPrimPool(grp, matBronzeSteel, "mezz_steel");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mezz_glass");

    // West & East mezzanine galleries (X in [±10.5, ±21.1], Z in [-17.1, +14.1])
    for (const sign of [-1, 1]) {
      const gx = sign * 15.8;
      poolSlab.get(48).addBox(gx, MEZZ_Y, -1.5, 10.6, 0.42, 31.2, colIvory, { groundY: 0.0 });
      poolWood.get(48).addBox(gx, MEZZ_Y - 0.24, -1.5, 10.2, 0.08, 30.8, colParotaDark, { groundY: 0.0 });
      // Fascia bronze trim
      poolSteel.get(32).addBox(sign * 10.5, MEZZ_Y, -1.5, 0.14, 0.48, 31.3, colBronze, { groundY: 0.0 });

      // Glass + parota handrail balustrade along atrium edge (Z: -11.5..+14.1)
      poolGlass.get(32).addBox(sign * 10.65, MEZZ_Y + 0.72, 1.3, 0.06, 1.02, 25.6, colGlassTint, { groundY: 0.0 });
      poolWood.get(32).addBox(sign * 10.65, MEZZ_Y + 1.25, 1.3, 0.12, 0.08, 25.8, colParota, { groundY: 0.0 });
      for (let z = -11.2; z <= 13.8; z += 2.5) {
        poolSteel.get(32).addBox(sign * 10.65, MEZZ_Y + 0.72, z, 0.07, 1.05, 0.07, colBronze, { groundY: 0.0 });
      }
    }

    // Rear -Z connecting mezzanine bridge gallery (X in [-10.5, +10.5], Z in [-17.1, -11.5])
    poolSlab.get(48).addBox(0, MEZZ_Y, -14.3, 21.0, 0.42, 5.6, colIvory, { groundY: 0.0 });
    poolWood.get(48).addBox(0, MEZZ_Y - 0.24, -14.3, 20.6, 0.08, 5.2, colParotaDark, { groundY: 0.0 });
    poolSteel.get(32).addBox(0, MEZZ_Y, -11.5, 21.2, 0.48, 0.14, colBronze, { groundY: 0.0 });
    poolGlass.get(32).addBox(0, MEZZ_Y + 0.72, -11.65, 21.0, 1.02, 0.06, colGlassTint, { groundY: 0.0 });
    poolWood.get(32).addBox(0, MEZZ_Y + 1.25, -11.65, 21.2, 0.08, 0.12, colParota, { groundY: 0.0 });
    for (let x = -10.0; x <= 10.0; x += 2.5) {
      poolSteel.get(32).addBox(x, MEZZ_Y + 0.72, -11.65, 0.07, 1.05, 0.07, colBronze, { groundY: 0.0 });
    }

    // Twin open architectural dog-leg staircases inside the rear side wings (X = ±16.8, clear of central axis!)
    for (const sign of [-1, 1]) {
      const sxCenter = sign * 16.4;
      const landingY = MEZZ_Y * 0.5;
      // Intermediate floating landing slab at Z = -14.2
      poolSlab.get(48).addBox(sxCenter, landingY, -14.6, 4.4, 0.24, 2.2, colSand, { groundY: 0.0 });
      poolSteel.get(32).addBox(sxCenter, 1.3, -15.4, 0.28, 2.6, 0.28, colBronze, { groundY: 0.0 });
      poolSteel.get(32).addBox(sxCenter + sign * 1.4, 1.3, -15.4, 0.22, 2.6, 0.22, colBronze, { groundY: 0.0 });

      // Lower flight (12 treads climbing from Z = -8.6 -> -13.5, Y = 0.06 -> 2.6)
      const nSteps = 12;
      for (let i = 0; i < nSteps; i++) {
        const t = (i + 0.5) / nSteps;
        const ty = 0.06 + t * (landingY - 0.06);
        const tz = -8.6 - t * 4.9;
        poolWood.get(32).addBox(sxCenter - sign * 0.95, ty, tz, 1.65, 0.08, 0.36, colParota, { groundY: 0.0 });
      }
      // Lower central steel stringer & twin tube handrails
      poolSteel.get(96).addTube(
        [[sxCenter - sign * 0.95, 0.16, -8.5], [sxCenter - sign * 0.95, landingY - 0.1, -13.6]],
        0.085,
        8,
        colBronze,
        { groundY: 0.0 }
      );
      for (const railSide of [-0.82, 0.82]) {
        poolSteel.get(96).addTube(
          [[sxCenter - sign * 0.95 + railSide, 0.98, -8.5], [sxCenter - sign * 0.95 + railSide, landingY + 0.95, -13.6]],
          0.032,
          8,
          colBrass,
          { groundY: 0.0 }
        );
      }

      // Upper flight (12 treads returning from Z = -13.5 -> -8.6, Y = 2.6 -> 5.2)
      for (let i = 0; i < nSteps; i++) {
        const t = (i + 0.5) / nSteps;
        const ty = landingY + t * (MEZZ_Y - landingY);
        const tz = -13.5 + t * 4.9;
        poolWood.get(32).addBox(sxCenter + sign * 0.95, ty, tz, 1.65, 0.08, 0.36, colParota, { groundY: 0.0 });
      }
      poolSteel.get(96).addTube(
        [[sxCenter + sign * 0.95, landingY - 0.08, -13.6], [sxCenter + sign * 0.95, MEZZ_Y - 0.12, -8.5]],
        0.10,
        8,
        colBronze,
        { groundY: 0.0 }
      );
      for (const railSide of [-0.82, 0.82]) {
        poolSteel.get(96).addTube(
          [[sxCenter + sign * 0.95 + railSide, landingY + 0.95, -13.6], [sxCenter + sign * 0.95 + railSide, MEZZ_Y + 0.95, -8.5]],
          0.032,
          8,
          colBrass,
          { groundY: 0.0 }
        );
      }
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({
      name: "Mezzanine_And_Stair_Core",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Vaulted steel/parota skylight ribs & coffered side roofs, maxY <= 14.0m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolSteel = createPrimPool(grp, matBronzeSteel, "roof_steel");
    const poolWood = createPrimPool(grp, matParota, "roof_wood");
    const poolStone = createPrimPool(grp, matTravertine, "roof_stone");
    const poolGlass = createPrimPool(grp, matWarmGlass, "roof_glass");

    // Solid coffered side roof decks over East and West galleries (Y = 11.45..11.85)
    for (const sign of [-1, 1]) {
      poolStone.get(48).addBox(sign * 16.0, 11.65, -1.5, 11.2, 0.42, 32.2, shadeColor(colSand, 0.92), { groundY: 0.0 });
      // Parota timber acoustic ceiling baffles along gallery soffits
      for (let z = -16.0; z <= 13.0; z += 1.45) {
        poolWood.get(32).addBox(sign * 16.0, 11.34, z, 10.0, 0.18, 0.12, colParota, { groundY: 0.0 });
      }
    }

    // Curved arched structural bronze ribs spanning the central skylight atrium (Y: 11.35 -> 13.78m)
    const ribCount = 13;
    for (let i = 0; i < ribCount; i++) {
      const z = -16.2 + (i / (ribCount - 1)) * 29.4;
      addCurvedRib(poolSteel, ATRIUM_X * 2 + 0.4, z, 11.35, 13.68, 0.28, 0.24, 24, colBronze, { groundY: 0.0 });
      // Secondary interior parota wood warmth fin inset slightly under each steel rib
      addCurvedRib(poolWood, ATRIUM_X * 2 - 0.3, z, 11.25, 13.42, 0.12, 0.34, 22, colParota, { groundY: 0.0 });
    }

    // Longitudinal purlins tying the vaulted skylight together
    for (const px of [-9.2, -6.2, -3.1, 0, 3.1, 6.2, 9.2]) {
      const t = px / 10.5;
      const py = 11.35 + Math.sqrt(Math.max(0.0, 1 - t * t)) * 2.33;
      poolSteel.get(32).addBox(px, py + 0.08, -1.5, 0.16, 0.18, 30.2, colBronze, { groundY: 0.0 });
    }

    // Curved glazed skylight shell spanning the atrium (maxY strictly 13.92 <= 14.0m)
    addParametricPatch(
      poolGlass,
      28,
      22,
      (u, v) => {
        const a = Math.PI * (1 - u);
        const x = Math.cos(a) * (ATRIUM_X + 0.2);
        const y = 11.45 + Math.sin(a) * 2.45;
        const z = -16.8 + v * 30.6;
        return [x, y, z];
      },
      () => colGlassTint,
      { groundY: 0.0, aoStrength: 0.06, uvScaleU: 8, uvScaleV: 12 }
    );

    // Ridge bronze skylight cap monitor beam
    poolSteel.get(32).addBox(0, 13.90, -1.5, 0.56, 0.16, 30.8, colBrass, { groundY: 0.0 });

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({
      name: "Skylight_Or_Ceiling_Ribs",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (Clear 4.8m+ central corridor! Kiosks, benches, bistro tables, olive trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolStone = createPrimPool(grp, matTravertine, "fix_stone");
    const poolWood = createPrimPool(grp, matParota, "fix_wood");
    const poolSteel = createPrimPool(grp, matBronzeSteel, "fix_steel");
    const poolGlass = createPrimPool(grp, matWarmGlass, "fix_glass");
    const poolBotanical = createPrimPool(grp, matBotanical, "fix_botanical");
    const poolGlow = createPrimPool(grp, matAmberCove, "fix_glow");

    // Ground-level gourmet artisan kiosks tucked strictly in the side arcades (X = ±14.8, leaving central atrium open)
    for (const sign of [-1, 1]) {
      addGourmetKiosk(poolStone, poolWood, poolSteel, poolGlass, poolGlow, sign * 15.2, 0.06, 7.6, -sign, colIvory, colSand, colParota, colBronze, colAmber);
      addGourmetKiosk(poolStone, poolWood, poolSteel, poolGlass, poolGlow, sign * 15.2, 0.06, -0.8, -sign, colIvory, colSand, colParota, colBronze, colAmber);
    }

    // Sculpted travertine & parota lounge benches flanking the 6m central promenade (X = ±5.6)
    for (const sign of [-1, 1]) {
      for (const bz of [-10.0, -3.5, 3.0, 9.2]) {
        addBeveledBench(poolStone, poolWood, poolSteel, sign * 5.8, 0.06, bz, 3.1, 0.92, Math.PI * 0.5, colIvory, colParota, colBronze);
      }
    }

    // Ground-level sculpted olive/ficus tree planters strictly outside the central walking corridor
    const treePlanters = [
      [-8.2, 11.2, 1.9, 1.9, 0.68, 101],
      [8.2, 11.2, 1.9, 1.9, 0.68, 202],
      [-8.2, -13.5, 2.0, 2.0, 0.72, 303],
      [8.2, -13.5, 2.0, 2.0, 0.72, 404],
      [-13.5, 16.75, 2.0, 1.5, 0.58, 505],
      [13.5, 16.75, 2.0, 1.5, 0.58, 606],
    ];
    for (const [tx, tz, sx, sz, h, seed] of treePlanters) {
      const yBase = tz > 14.6 ? 0.16 : 0.06;
      addSculptedPlanter(poolStone, poolSteel, poolBotanical, poolGlow, tx, yBase, tz, sx, sz, h, true, seed, colIvory, colBronze, colSoil, colParotaDark, colJade, colAmber);
    }

    // Low ornamental botanical divider planters along arcade edges
    for (const sign of [-1, 1]) {
      for (const pz of [-6.8, -0.2, 6.4]) {
        addSculptedPlanter(poolStone, poolSteel, poolBotanical, poolGlow, sign * 8.4, 0.06, pz, 1.15, 2.6, 0.52, false, 700 + Math.abs(pz * 10), colSand, colBronze, colSoil, colParotaDark, colLeafWarm, colAmber);
      }
    }

    // Upper mezzanine gourmet terrace bistro tables & chairs (Y = MEZZ_Y + 0.21)
    const mezzTopY = MEZZ_Y + 0.21;
    let seedIdx = 1;
    for (const sign of [-1, 1]) {
      for (const tz of [-5.5, -1.5, 2.5, 6.5, 10.5]) {
        addBistroSet(poolStone, poolWood, poolSteel, sign * 13.8, mezzTopY, tz, seedIdx++, colIvory, colParota, colBronze);
        addBistroSet(poolStone, poolWood, poolSteel, sign * 18.2, mezzTopY, tz, seedIdx++, colIvory, colParota, colBronze);
      }
    }
    // Rear bridge overlook bistro sets
    for (const bx of [-6.0, -2.0, 2.0, 6.0]) {
      addBistroSet(poolStone, poolWood, poolSteel, bx, mezzTopY, -14.2, seedIdx++, colIvory, colParota, colBronze);
    }

    // Wayfinding directory totem monoliths near vestibule flanks (clear of central opening)
    for (const sign of [-1, 1]) {
      const dx = sign * 5.2;
      poolSteel.get(32).addBox(dx, 1.25, 13.2, 0.78, 2.38, 0.22, colBronze, { groundY: 0.0 });
      poolStone.get(32).addBox(dx, 1.28, 13.32, 0.62, 1.85, 0.04, colIvory, { groundY: 0.0 });
      poolGlow.get(32).addBox(dx, 2.30, 13.33, 0.64, 0.08, 0.04, colOrange, { groundY: 0.0 });
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({
      name: "Interior_Displays_Benches_Fixtures",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Continuous indirect LED coves + suspended geometric ring chandeliers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matAmberCove, "cove_amber");
    const poolBrass = createPrimPool(grp, matBronzeSteel, "cove_brass");

    // Continuous warm amber indirect LED coves along mezzanine fascia underside
    for (const sign of [-1, 1]) {
      poolGlow.get(32).addBox(sign * 10.62, MEZZ_Y - 0.24, -1.5, 0.16, 0.06, 30.8, colAmberBright, { groundY: 0.0 });
      poolGlow.get(32).addBox(sign * 10.52, MEZZ_Y + 0.20, -1.5, 0.08, 0.06, 30.8, colAmber, { groundY: 0.0 });
      // Upper cornice uplight cove strips washing the vaulted skylight
      poolGlow.get(32).addBox(sign * (ATRIUM_X - 0.35), 11.22, -1.5, 0.22, 0.08, 30.0, colAmberBright, { groundY: 0.0 });
      // Wall-wash sconces along perimeter piers
      for (const sz of [-11.5, -5.5, 0.5, 6.5, 11.5]) {
        poolBrass.get(32).addBox(sign * 20.95, 3.2, sz, 0.14, 0.42, 0.18, colBrass, { groundY: 0.0 });
        poolGlow.get(32).addBox(sign * 20.92, 3.45, sz, 0.16, 0.10, 0.16, colAmberBright, { groundY: 0.0 });
        poolGlow.get(32).addBox(sign * 20.92, 2.95, sz, 0.16, 0.10, 0.16, colAmber, { groundY: 0.0 });
      }
    }
    // Rear mezzanine bridge cove strip
    poolGlow.get(32).addBox(0, MEZZ_Y - 0.24, -11.62, 20.8, 0.06, 0.16, colAmberBright, { groundY: 0.0 });

    // Suspended sculptural bronze & warm-amber OLED ring chandeliers high in the central atrium (Y = 8.4..10.4m)
    for (const cz of [-9.5, -1.5, 6.5]) {
      const ringY = 8.8;
      const rOuter = 2.65;
      const rInner = 2.48;
      poolBrass.get(180).addRing(0, ringY, cz, rInner, rOuter, 0.18, 28, colBrass, { groundY: 0.0 });
      poolGlow.get(180).addRing(0, ringY - 0.04, cz, rInner + 0.02, rOuter - 0.02, 0.06, 28, colAmberBright, { groundY: 0.0 });
      // Inner secondary floating halo ring
      poolBrass.get(160).addRing(0, ringY + 0.65, cz, 1.35, 1.48, 0.14, 24, colBronze, { groundY: 0.0 });
      poolGlow.get(160).addRing(0, ringY + 0.61, cz, 1.36, 1.47, 0.05, 24, colAmber, { groundY: 0.0 });
      // Suspension cables up to vaulted skylight purlins
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI * 0.5) + Math.PI * 0.25;
        const sx = Math.cos(ang) * (rInner + 0.08);
        const sz = cz + Math.sin(ang) * (rInner + 0.08);
        poolBrass.get(48).addTube([[sx, ringY + 0.18, sz], [sx, 13.0, sz]], 0.016, 6, colBronze, { groundY: 0.0 });
      }
      // Warm amber pendant globe cluster hanging inside the halo
      for (let p = 0; p < 5; p++) {
        const pang = (p / 5) * TAU;
        const px = Math.cos(pang) * 0.72;
        const pz = cz + Math.sin(pang) * 0.72;
        const py = ringY - 0.45 - (p % 2) * 0.42;
        poolBrass.get(32).addTube([[px, ringY + 0.72, pz], [px, py + 0.14, pz]], 0.012, 5, colBrass, { groundY: 0.0 });
        poolGlow.get(120).addSphere(px, py, pz, 0.14, 0.14, 0.14, 7, 10, colAmberBright, { groundY: 0.0 });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({
      name: "Warm_Amber_Lighting_Coves",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // Root Node Assembly matching WORK_QUEUE.json requiredParts + entrance_main
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const expectedChildren = entry.requiredParts.filter((p) => p !== rootName);
  if (!expectedChildren.includes("entrance_main")) {
    expectedChildren.push("entrance_main");
  }
  const childIndices = expectedChildren.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required child node: ${name}`);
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
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...expectedChildren],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FRONT_Z,
        widthM: PORTAL_W_HALF * 2,
        heightM: PORTAL_H,
        hollowDepthM: 6.5,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile}`);
  console.log(JSON.stringify(stats, null, 2));
}

buildI22();
