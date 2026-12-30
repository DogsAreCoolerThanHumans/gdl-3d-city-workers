#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C71
 * Jardines Vallarta Bloque Juan Palomar y Arias Sur (Zapopan / Guadalajara)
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
const SHARD_ID = "C71";
const BUILDER_NAME = "build_C71.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Juan Palomar y Arias";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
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

/**
 * Splits primitives so every primitive stays <= 46,000 vertices (2-byte Uint16 indices).
 */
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

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const b = Math.min(opts.bevel ?? 0.04, sx * 0.15, sy * 0.15, sz * 0.15);
  const mb = pool.get(96);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
  if (opts.cap && b > 0.005) {
    mb.addBox(cx, cy + sy * 0.5 + b * 0.5, cz, sx - b * 2, b, sz - b * 2, shadeColor(rgba, 1.05), opts);
  }
}

function addRecessedWindow(pools, cx, cy, cz, w, h, facing, cols, opts = {}) {
  // facing: "+Z", "-Z", "+X", "-X"
  const depth = opts.depth ?? 0.26;
  const frameT = opts.frameT ?? 0.07;
  const hasMullion = opts.mullion ?? true;
  const hasSill = opts.sill ?? true;
  const hasBalcony = Boolean(opts.balcony);
  const hasLouvers = Boolean(opts.louvers);

  const mbFrame = pools.iron.get(320);
  const mbGlass = pools.glass.get(48);
  const mbTrim = pools.trim.get(320);

  const isZ = facing === "+Z" || facing === "-Z";
  const sign = (facing === "+Z" || facing === "+X") ? 1 : -1;
  const yaw = isZ ? 0 : Math.PI * 0.5;

  const offsetPt = (along, yOff, out) => {
    if (isZ) return [cx + along, cy + yOff, cz + sign * out];
    return [cx + sign * out, cy + yOff, cz + along];
  };

  // Recessed warm glass pane
  const gp = offsetPt(0, 0, -depth * 0.45);
  mbGlass.addBox(gp[0], gp[1], gp[2], w - frameT * 1.4, h - frameT * 1.4, 0.04, cols.glass, {
    yaw,
    aoStrength: 0.22,
  });

  // Interior warm depth backing (behind glass for subtle evening depth)
  const bp = offsetPt(0, 0, -depth * 0.65);
  const interiorCol = opts.lit ? cols.litInterior : cols.darkInterior;
  mbFrame.addBox(bp[0], bp[1], bp[2], w - frameT, h - frameT, 0.04, interiorCol, {
    yaw,
    aoStrength: 0.12,
  });

  // Outer perimeter frame jambs + head + sill bar
  const ft = frameT;
  const topP = offsetPt(0, h * 0.5 - ft * 0.5, -depth * 0.15);
  const botP = offsetPt(0, -h * 0.5 + ft * 0.5, -depth * 0.15);
  const leftP = offsetPt(-w * 0.5 + ft * 0.5, 0, -depth * 0.15);
  const rightP = offsetPt(w * 0.5 - ft * 0.5, 0, -depth * 0.15);
  mbFrame.addBox(topP[0], topP[1], topP[2], w, ft, depth * 0.7, cols.bronze, { yaw });
  mbFrame.addBox(botP[0], botP[1], botP[2], w, ft, depth * 0.7, cols.bronze, { yaw });
  mbFrame.addBox(leftP[0], leftP[1], leftP[2], ft, h - ft * 2, depth * 0.7, cols.bronze, { yaw });
  mbFrame.addBox(rightP[0], rightP[1], rightP[2], ft, h - ft * 2, depth * 0.7, cols.bronze, { yaw });

  if (hasMullion) {
    const mp = offsetPt(0, 0, -depth * 0.22);
    mbFrame.addBox(mp[0], mp[1], mp[2], 0.045, h - ft * 2, 0.08, cols.bronze, { yaw });
    const tp = offsetPt(0, h * 0.18, -depth * 0.22);
    mbFrame.addBox(tp[0], tp[1], tp[2], w - ft * 2, 0.045, 0.08, cols.bronze, { yaw });
  }

  // Stone surround trim: lintel + sill
  if (hasSill) {
    const sp = offsetPt(0, -h * 0.5 - 0.06, 0.08);
    mbTrim.addBox(sp[0], sp[1], sp[2], w + 0.26, 0.11, 0.34, cols.cantera, { yaw });
    const lp = offsetPt(0, h * 0.5 + 0.08, 0.06);
    mbTrim.addBox(lp[0], lp[1], lp[2], w + 0.28, 0.15, 0.28, cols.cantera, { yaw });
  }

  // Optional wrought-iron balcony with slab, handrail & pickets
  if (hasBalcony) {
    const balD = opts.balconyDepth ?? 0.72;
    const balW = w + 0.36;
    const slabP = offsetPt(0, -h * 0.5 - 0.08, balD * 0.5);
    mbTrim.addBox(slabP[0], slabP[1], slabP[2], balW, 0.16, balD, cols.travertine, { yaw });

    const railH = 0.96;
    const railY = -h * 0.5 + railH;
    const frontRail = offsetPt(0, railY, balD - 0.05);
    mbFrame.addBox(frontRail[0], frontRail[1], frontRail[2], balW, 0.05, 0.05, cols.steelDark, { yaw });

    const sideL = offsetPt(-balW * 0.5 + 0.025, railY, balD * 0.5);
    const sideR = offsetPt(balW * 0.5 - 0.025, railY, balD * 0.5);
    mbFrame.addBox(sideL[0], sideL[1], sideL[2], 0.05, 0.05, balD, cols.steelDark, { yaw });
    mbFrame.addBox(sideR[0], sideR[1], sideR[2], 0.05, 0.05, balD, cols.steelDark, { yaw });

    const nPickets = Math.max(4, Math.floor(balW / 0.36));
    for (let i = 0; i <= nPickets; i++) {
      const along = -balW * 0.5 + 0.06 + ((balW - 0.12) * i) / nPickets;
      const pk = offsetPt(along, -h * 0.5 + railH * 0.5, balD - 0.05);
      mbFrame.addBox(pk[0], pk[1], pk[2], 0.025, railH, 0.025, cols.steelDark, { yaw });
    }
    const midRail = offsetPt(0, -h * 0.5 + railH * 0.5, balD - 0.05);
    mbFrame.addBox(midRail[0], midRail[1], midRail[2], balW, 0.025, 0.03, cols.steelDark, { yaw });
  }

  // Optional warm parota wood louver screen on one side
  if (hasLouvers) {
    const lvCount = 5;
    for (let i = 0; i < lvCount; i++) {
      const along = w * 0.5 + 0.12 + i * 0.11;
      const lp = offsetPt(along, 0, 0.14);
      mbTrim.addBox(lp[0], lp[1], lp[2], 0.04, h + 0.08, 0.14, cols.parota, { yaw });
    }
  }
}

function addSolarHeater(poolFrame, poolGlass, x, y0, z, yaw, cols) {
  const mbF = poolFrame.get(220);
  const mbG = poolGlass.get(64);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];

  // Support legs
  for (const [lx, lz] of [[-0.65, -0.55], [0.65, -0.55], [-0.65, 0.55], [0.65, 0.55]]) {
    const p = xf(lx, 0, lz);
    const hLeg = lz < 0 ? 1.05 : 0.35;
    mbF.addBox(p[0], y0 + hLeg * 0.5, p[2], 0.06, hLeg, 0.06, cols.steelDark, { yaw });
  }
  // Insulated horizontal cylindrical tank
  const tp = xf(0, 1.18, -0.58);
  mbF.addBox(tp[0], tp[1], tp[2], 1.56, 0.42, 0.42, cols.travertine, { yaw });
  // Angled collector array (6 warm-tinted glass vacuum tubes)
  for (let i = 0; i < 6; i++) {
    const lx = -0.60 + i * 0.24;
    const p0 = xf(lx, 0.34, 0.58);
    const p1 = xf(lx, 1.08, -0.45);
    mbG.addTube([p0, p1], 0.046, 5, cols.solarTube, { aoStrength: 0.25 });
  }
}

function addTinaco(pool, x, y0, z, cols) {
  const mb = pool.get(180);
  // Concrete support pad
  mb.addBox(x, y0 + 0.15, z, 1.35, 0.3, 1.35, cols.cantera);
  // Ribbed cylindrical water tank
  mb.addLathe(
    x,
    y0 + 0.3,
    z,
    [
      [0.0, 0.0],
      [0.52, 0.0],
      [0.55, 0.18],
      [0.54, 0.52],
      [0.57, 0.62],
      [0.54, 0.72],
      [0.54, 1.08],
      [0.44, 1.24],
      [0.24, 1.28],
      [0.24, 1.38],
      [0.0, 1.38],
    ],
    10,
    cols.tinaco,
    { groundY: y0 }
  );
}

function addScreenedHvac(poolWall, poolMetal, x, y0, z, sx, sy, sz, cols) {
  const mbW = poolWall.get(220);
  const mbM = poolMetal.get(180);
  // Louvered acoustic screen enclosure around condenser units
  const t = 0.08;
  mbW.addBox(x, y0 + sy * 0.5, z + sz * 0.5, sx, sy, t, cols.stuccoWarm);
  mbW.addBox(x, y0 + sy * 0.5, z - sz * 0.5, sx, sy, t, cols.stuccoWarm);
  mbW.addBox(x - sx * 0.5, y0 + sy * 0.5, z, t, sy, sz, cols.stuccoWarm);
  mbW.addBox(x + sx * 0.5, y0 + sy * 0.5, z, t, sy, sz, cols.stuccoWarm);

  // Horizontal louver bars on +Z & -Z sides
  for (let i = 0; i < 4; i++) {
    const ly = y0 + 0.25 + i * ((sy - 0.35) / 3);
    mbM.addBox(x, ly, z + sz * 0.5 + 0.05, sx - 0.1, 0.06, 0.05, cols.steelDark);
    mbM.addBox(x, ly, z - sz * 0.5 - 0.05, sx - 0.1, 0.06, 0.05, cols.steelDark);
  }
  // Inner condenser unit & fan ring
  const ux = x - sx * 0.18;
  mbM.addBox(ux, y0 + 0.45, z, 0.92, 0.9, 0.72, cols.darkSlate);
  mbM.addRing(ux, y0 + 0.9, z, 0.24, 0.3, 0.06, 12, cols.steelDark);
  if (sx > 2.2) {
    const ux2 = x + sx * 0.18;
    mbM.addBox(ux2, y0 + 0.45, z, 0.92, 0.9, 0.72, cols.darkSlate);
    mbM.addRing(ux2, y0 + 0.9, z, 0.24, 0.3, 0.06, 12, cols.steelDark);
  }
}

function addSkylightMonitor(poolFrame, poolGlass, x, y0, z, sx, sz, h, cols) {
  const mbF = poolFrame.get(160);
  const mbG = poolGlass.get(80);
  // Concrete curb
  mbF.addBox(x, y0 + 0.18, z, sx + 0.24, 0.36, sz + 0.24, cols.travertine);
  // Glazed hipped pyramid / gabled skylight
  mbG.addGabledRoof(x, y0 + 0.36, z, sx, h, sz, cols.glass, { groundY: y0 });
  // Bronze ridge bar and ribs
  mbF.addBox(x, y0 + 0.36 + h, z, sx + 0.1, 0.07, 0.09, cols.bronze);
  const ribs = Math.max(2, Math.floor(sx / 0.9));
  for (let i = 0; i <= ribs; i++) {
    const rx = x - sx * 0.5 + (sx * i) / ribs;
    mbF.addTube(
      [
        [rx, y0 + 0.36, z - sz * 0.5],
        [rx, y0 + 0.36 + h, z],
        [rx, y0 + 0.36, z + sz * 0.5],
      ],
      0.032,
      6,
      cols.bronze
    );
  }
}

function addStreetLamp(poolMetal, poolOled, x, y0, z, cols) {
  const mbM = poolMetal.get(220);
  const mbL = poolOled.get(120);
  // Fluted cast-iron base pedestal
  mbM.addLathe(
    x,
    y0,
    z,
    [
      [0.0, 0.0],
      [0.24, 0.0],
      [0.22, 0.18],
      [0.16, 0.32],
      [0.17, 0.85],
      [0.12, 1.0],
      [0.075, 1.2],
      [0.055, 4.35],
      [0.11, 4.55],
      [0.06, 4.7],
    ],
    8,
    cols.steelDark,
    { groundY: y0 }
  );
  // Decorative crossarm & bracket
  mbM.addBox(x, y0 + 4.42, z, 0.62, 0.055, 0.055, cols.bronze);
  // Warm amber OLED luminaire globe & bronze cap
  mbL.addSphere(x, y0 + 4.86, z, 0.21, 0.24, 0.21, 6, 8, cols.amberGlow, { groundY: y0 });
  mbM.addCylinder(x, y0 + 5.06, z, 0.24, 0.04, 0.16, 8, cols.steelDark, { groundY: y0 });
}

function addBollard(poolMetal, poolOled, x, y0, z, cols) {
  const mbM = poolMetal.get(120);
  const mbL = poolOled.get(60);
  mbM.addCylinder(x, y0, z, 0.115, 0.105, 0.78, 8, cols.darkSlate, { groundY: y0 });
  mbL.addCylinder(x, y0 + 0.78, z, 0.102, 0.102, 0.08, 8, cols.amberGlow, { groundY: y0 });
  mbM.addCylinder(x, y0 + 0.86, z, 0.112, 0.09, 0.08, 8, cols.bronze, { groundY: y0 });
}

function addBench(poolWood, poolMetal, x, y0, z, yaw, cols) {
  const mbW = poolWood.get(140);
  const mbM = poolMetal.get(120);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];

  for (const lx of [-0.72, 0.0, 0.72]) {
    const legF = xf(lx, 0.22, 0.22);
    const legB = xf(lx, 0.42, -0.22);
    mbM.addBox(legF[0], legF[1], legF[2], 0.055, 0.44, 0.055, cols.steelDark, { yaw });
    mbM.addBox(legB[0], legB[1], legB[2], 0.055, 0.84, 0.055, cols.steelDark, { yaw });
  }
  for (let i = 0; i < 4; i++) {
    const p = xf(0, 0.46, -0.18 + i * 0.12);
    mbW.addBox(p[0], p[1], p[2], 1.76, 0.04, 0.095, cols.parotaLight, { yaw });
  }
  for (let i = 0; i < 3; i++) {
    const p = xf(0, 0.62 + i * 0.12, -0.23);
    mbW.addBox(p[0], p[1], p[2], 1.76, 0.09, 0.035, cols.parota, { yaw });
  }
}

function buildC71() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C71_Jardines_Vallarta_Juan_Palomar_y_Arias_Sur");

  // Warm Zero-Blue Jardines Vallarta PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Juan_Palomar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matBanqueta = scene.addMaterial("Concreto_Banqueta_016m", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matMasonry = scene.addMaterial("Fachadas_Jardines_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Y_Bronce_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.40, 0.32, 0.24, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_GDL", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json paletteHexes + warm Guadalajara zero-blue tones
  const cols = {
    stuccoCream: hexToLinear("#E8DEC8"),
    stuccoWarm: hexToLinear("#D6C5AA"),
    terracotta: hexToLinear("#B86B43"),
    terracottaDeep: hexToLinear("#9A5232"),
    whiteElasto: hexToLinear("#F2EFE9"),
    darkSlate: hexToLinear("#4A4845"),
    jade: hexToLinear("#2D6A4F"),
    foliageLight: hexToLinear("#447D54"),
    jacaranda: hexToLinear("#9B5E82"), // warm muted plum-violet (R > B > G, zero cool-blue)
    primavera: hexToLinear("#E8AA38"),
    asphalt: hexToLinear("#322E2B"),
    asphaltEdge: hexToLinear("#403A36"),
    banqueta: hexToLinear("#DDD6C8"),
    curbStone: hexToLinear("#C5BBAA"),
    travertine: hexToLinear("#EFE8DA"),
    cantera: hexToLinear("#D4B996"),
    tactileYellow: hexToLinear("#E4A82A"),
    parota: hexToLinear("#6E4428"),
    parotaLight: hexToLinear("#96613E"),
    bronze: hexToLinear("#9E7042"),
    steelDark: hexToLinear("#26221F"),
    soil: hexToLinear("#3E2F23"),
    tinaco: hexToLinear("#C8B9A6"),
    solarTube: hexToLinear("#5C4636"),
    glass: hexToLinear("#6B533E"),
    litInterior: hexToLinear("#B57B3C"),
    darkInterior: hexToLinear("#2E2620"),
    amberGlow: hexToLinear("#FFB74D"),
    orangeAccent: hexToLinear("#FF6B00"),
  };

  // Spatial constants (exact 68m x 18m x 92m envelope, base Y = 0.0000)
  //   X in [-34.0, +34.0] (68.0m)
  //   Z in [-46.0, +46.0] (92.0m)
  //   Banqueta outer edge: X in [-29.0, +29.0], Z in [-37.0, +36.0]
  //   South block footprint: X in [-25.0, +25.0], Z in [+6.5, +30.0] (+Z main facade STRICTLY at Z = +30.0m)
  //   North block footprint: X in [-25.0, +25.0], Z in [-31.0, -6.5]
  //   Central landscaped pedestrian andador: X in [-29.0, +29.0], Z in [-6.5, +6.5] at Y = 0.16m
  const Y_BANQ = 0.16;
  const SOUTH_FRONT_Z = 30.0;
  const SOUTH_BACK_Z = 6.5;
  const NORTH_FRONT_Z = -6.5;
  const NORTH_BACK_Z = -31.0;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes Y=0.0000 roadbed base)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "roadbed_asphalt");
    const poolBanq = createPrimPool(grp, matBanqueta, "banqueta_016m");
    const poolCurb = createPrimPool(grp, matBanqueta, "curb_bevels");
    const poolIron = createPrimPool(grp, matBronzeIron, "road_manholes");

    // Continuous parcel asphalt base resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.015, 0, 68.0, 0.03, 92.0, cols.asphalt, { groundY: 0.0 });

    // Crowned Av. Juan Palomar y Arias (+Z street strip, Z: +36..+46)
    addParametricPatch(
      poolRoad,
      54,
      10,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 36.0 + v * 10.0;
        const crown = 0.025 * Math.sin(v * Math.PI);
        return [x, 0.03 + crown, z];
      },
      (u, v) => ((Math.floor(u * 20) + Math.floor(v * 6)) % 2 === 0 ? cols.asphalt : cols.asphaltEdge),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 4 }
    );

    // Crowned rear residential street (-Z strip, Z: -46..-37)
    addParametricPatch(
      poolRoad,
      48,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -46.0 + v * 9.0;
        const crown = 0.02 * Math.sin(v * Math.PI);
        return [x, 0.03 + crown, z];
      },
      (u, v) => ((Math.floor(u * 18) + Math.floor(v * 5)) % 2 === 0 ? cols.asphalt : cols.asphaltEdge),
      { groundY: 0.0, uvScaleU: 14, uvScaleV: 3 }
    );

    // Crosswalk zebra stripes on Av. Juan Palomar y Arias (+Z)
    for (const cx of [-26.5, 26.5]) {
      for (let i = 0; i < 6; i++) {
        poolCurb.get(32).addBox(cx, 0.056, 37.3 + i * 1.35, 3.2, 0.012, 0.55, cols.whiteElasto);
      }
    }
    // Center dashed lane dividers on +Z avenue
    for (let x = -22; x <= 22; x += 5.5) {
      poolCurb.get(32).addBox(x, 0.058, 41.0, 2.6, 0.012, 0.16, cols.tactileYellow);
    }
    // Storm drain manholes
    for (const [mx, mz] of [[-12, 38.2], [12, 38.2], [-10, -40.5], [14, -40.5]]) {
      poolIron.get(80).addCylinder(mx, 0.032, mz, 0.42, 0.42, 0.035, 16, cols.steelDark);
      poolIron.get(80).addRing(mx, 0.067, mz, 0.34, 0.41, 0.01, 16, cols.bronze);
    }

    // Continuous 0.16m raised banqueta slab spanning both blocks + central pedestrian andador
    // X in [-29.0, +29.0] (58.0m), Z in [-37.0, +36.0] (73.0m)
    poolBanq.get(64).addBox(0, Y_BANQ * 0.5, -0.5, 58.0, Y_BANQ, 73.0, cols.banqueta, { groundY: 0.0 });

    // Beveled concrete curb perimeter stones along all 4 sides
    const segLen = 2.0;
    // +Z and -Z curbs
    for (let x = -28.0; x <= 28.0; x += segLen) {
      const shade = (Math.round(x) % 4 === 0) ? 1.02 : 0.96;
      const cCol = shadeColor(cols.curbStone, shade);
      // Skip corners for tactile wheelchair ramps
      if (Math.abs(x) < 26.2) {
        // +Z curb with bevel
        poolCurb.get(48).addBox(x, 0.08, 35.86, segLen - 0.04, 0.16, 0.28, cCol);
        poolCurb.get(48).addBox(x, 0.165, 35.82, segLen - 0.04, 0.025, 0.18, shadeColor(cCol, 1.04));
        // -Z curb with bevel
        poolCurb.get(48).addBox(x, 0.08, -36.86, segLen - 0.04, 0.16, 0.28, cCol);
        poolCurb.get(48).addBox(x, 0.165, -36.82, segLen - 0.04, 0.025, 0.18, shadeColor(cCol, 1.04));
      }
    }
    // -X and +X curbs
    for (let z = -35.0; z <= 34.0; z += segLen) {
      const shade = (Math.round(z) % 4 === 0) ? 1.02 : 0.96;
      const cCol = shadeColor(cols.curbStone, shade);
      if (z > -34.2 && z < 33.2) {
        poolCurb.get(48).addBox(-28.86, 0.08, z, 0.28, 0.16, segLen - 0.04, cCol);
        poolCurb.get(48).addBox(-28.82, 0.165, z, 0.18, 0.025, segLen - 0.04, shadeColor(cCol, 1.04));
        poolCurb.get(48).addBox(28.86, 0.08, z, 0.28, 0.16, segLen - 0.04, cCol);
        poolCurb.get(48).addBox(28.82, 0.165, z, 0.18, 0.025, segLen - 0.04, shadeColor(cCol, 1.04));
      }
    }

    // Scored travertine paving grid on the central pedestrian andador (Z: -6.5..+6.5)
    for (let ix = -13; ix <= 13; ix++) {
      for (let iz = -2; iz <= 2; iz++) {
        const px = ix * 2.0;
        const pz = iz * 2.1;
        const alt = (ix + iz) % 2 === 0;
        poolCurb.get(32).addBox(
          px,
          Y_BANQ + 0.008,
          pz,
          1.92,
          0.016,
          2.02,
          alt ? cols.travertine : shadeColor(cols.cantera, 1.04)
        );
      }
    }

    // Decorative +Z entrance plaza forecourt carpet leading up to entrance_main (X:-4.5..4.5, Z:30.0..35.6)
    for (let ix = -2; ix <= 2; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        poolCurb.get(32).addBox(
          ix * 1.85,
          Y_BANQ + 0.01,
          30.9 + iz * 1.8,
          1.78,
          0.02,
          1.72,
          (ix + iz) % 2 === 0 ? cols.travertine : cols.cantera
        );
      }
    }

    nodeMap.set(
      "Sidewalk_Banqueta_016m_BeveledCurb",
      scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index })
    );
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 accessible corner ramps w/ tactile domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matBanqueta, "ramp_concrete");
    const poolYellow = createPrimPool(grp, matBanqueta, "ramp_tactile_yellow");

    const rampSpecs = [
      { x: -27.2, z: 35.1, yaw: 0 },
      { x: 27.2, z: 35.1, yaw: 0 },
      { x: -28.1, z: 34.0, yaw: Math.PI * 0.5 },
      { x: 28.1, z: 34.0, yaw: -Math.PI * 0.5 },
      { x: -27.2, z: -36.1, yaw: Math.PI },
      { x: 27.2, z: -36.1, yaw: Math.PI },
      { x: -28.1, z: -35.0, yaw: Math.PI * 0.5 },
      { x: 28.1, z: -35.0, yaw: -Math.PI * 0.5 },
    ];

    for (const r of rampSpecs) {
      const c = Math.cos(r.yaw);
      const s = Math.sin(r.yaw);
      const xf = (lx, ly, lz) => [r.x + lx * c + lz * s, ly, r.z - lx * s + lz * c];

      // Sloped concrete ramp surface
      addParametricPatch(
        poolConc,
        10,
        8,
        (u, v) => {
          const lx = -1.0 + u * 2.0;
          const lz = -0.85 + v * 1.7;
          const ly = Y_BANQ * (1.0 - v) + 0.025;
          return xf(lx, ly, lz);
        },
        () => cols.banqueta,
        { groundY: 0.0 }
      );
      // Flared cheek curbs
      for (const side of [-1.06, 1.06]) {
        const cp = xf(side, 0.09, 0);
        poolConc.get(32).addBox(cp[0], cp[1], cp[2], 0.14, 0.17, 1.7, cols.curbStone, { yaw: r.yaw });
      }
      // Yellow tactile warning pad
      const pad = xf(0, 0.05, 0.52);
      poolYellow.get(32).addBox(pad[0], pad[1], pad[2], 1.84, 0.03, 0.62, cols.tactileYellow, { yaw: r.yaw });
      // Truncated dome studs
      for (let ix = 0; ix < 6; ix++) {
        for (let iz = 0; iz < 2; iz++) {
          const dp = xf(-0.72 + ix * 0.29, 0.068, 0.38 + iz * 0.26);
          poolYellow.get(24).addCylinder(dp[0], dp[1], dp[2], 0.036, 0.026, 0.022, 4, shadeColor(cols.tactileYellow, 1.08));
        }
      }
    }

    nodeMap.set(
      "Wheelchair_Tactile_Corner_Ramps",
      scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index })
    );
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 sloped curb cuts + garage gates)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matBanqueta, "driveway_aprons");
    const poolIron = createPrimPool(grp, matBronzeIron, "driveway_gates");

    const aprons = [
      { x: -18.5, z: 34.4, w: 4.8, yaw: 0 },
      { x: 18.5, z: 34.4, w: 4.8, yaw: 0 },
      { x: -18.5, z: -35.4, w: 4.8, yaw: Math.PI },
      { x: 18.5, z: -35.4, w: 4.8, yaw: Math.PI },
      { x: -27.4, z: 18.0, w: 4.4, yaw: -Math.PI * 0.5 },
      { x: 27.4, z: -18.0, w: 4.4, yaw: Math.PI * 0.5 },
    ];

    for (const a of aprons) {
      const c = Math.cos(a.yaw);
      const s = Math.sin(a.yaw);
      const xf = (lx, ly, lz) => [a.x + lx * c + lz * s, ly, a.z - lx * s + lz * c];

      // Sloped concrete apron
      addParametricPatch(
        poolConc,
        14,
        8,
        (u, v) => {
          const lx = -a.w * 0.5 + u * a.w;
          const lz = -1.6 + v * 3.2;
          const rib = Math.sin(v * Math.PI * 10) * 0.008;
          const ly = Y_BANQ * (1.0 - v * 0.85) + 0.012 + rib;
          return xf(lx, ly, lz);
        },
        (u, v) => (v > 0.85 ? cols.curbStone : cols.banqueta),
        { groundY: 0.0 }
      );
      // Recessed side wing curbs
      for (const side of [-a.w * 0.5 - 0.12, a.w * 0.5 + 0.12]) {
        const wp = xf(side, 0.10, 0);
        poolConc.get(32).addBox(wp[0], wp[1], wp[2], 0.24, 0.18, 3.2, cols.curbStone, { yaw: a.yaw });
      }
      // Subtle iron drain grate across apron throat
      const gp = xf(0, 0.045, 1.38);
      poolIron.get(32).addBox(gp[0], gp[1], gp[2], a.w - 0.1, 0.02, 0.24, cols.steelDark, { yaw: a.yaw });
      // Stone pillars & wrought-iron garage gate set back slightly
      for (const side of [-a.w * 0.5 + 0.15, a.w * 0.5 - 0.15]) {
        const pp = xf(side, Y_BANQ + 1.35, -3.9);
        poolConc.get(32).addBox(pp[0], pp[1], pp[2], 0.34, 2.7, 0.34, cols.cantera, { yaw: a.yaw });
      }
      const nBars = 14;
      for (let i = 0; i <= nBars; i++) {
        const lx = -a.w * 0.5 + 0.34 + ((a.w - 0.68) * i) / nBars;
        const bp = xf(lx, Y_BANQ + 1.25, -3.9);
        poolIron.get(24).addBox(bp[0], bp[1], bp[2], 0.04, 2.35, 0.04, cols.steelDark, { yaw: a.yaw });
      }
      const railTop = xf(0, Y_BANQ + 2.35, -3.9);
      const railBot = xf(0, Y_BANQ + 0.25, -3.9);
      poolIron.get(32).addBox(railTop[0], railTop[1], railTop[2], a.w - 0.6, 0.06, 0.06, cols.bronze, { yaw: a.yaw });
      poolIron.get(32).addBox(railBot[0], railBot[1], railBot[2], a.w - 0.6, 0.06, 0.06, cols.bronze, { yaw: a.yaw });
    }

    nodeMap.set(
      "Recessed_Driveway_Aprons",
      scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index })
    );
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside banqueta & andador)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matBanqueta, "tree_pit_curbs");
    const poolBot = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");

    const treeLocations = [
      // +Z banqueta (Av. Juan Palomar y Arias front) — leaving center open for entrance_main
      { x: -23.5, z: 33.4, kind: "jacaranda", h: 9.2 },
      { x: -12.0, z: 33.4, kind: "primavera", h: 8.6 },
      { x: -6.2, z: 33.4, kind: "jade", h: 7.4 },
      { x: 6.2, z: 33.4, kind: "jade", h: 7.6 },
      { x: 12.0, z: 33.4, kind: "jacaranda", h: 9.0 },
      { x: 23.5, z: 33.4, kind: "primavera", h: 8.8 },
      // -Z banqueta (rear street)
      { x: -23.5, z: -34.2, kind: "primavera", h: 8.5 },
      { x: -11.5, z: -34.2, kind: "jacaranda", h: 9.4 },
      { x: 0.0, z: -34.2, kind: "jade", h: 8.2 },
      { x: 11.5, z: -34.2, kind: "primavera", h: 8.9 },
      { x: 23.5, z: -34.2, kind: "jacaranda", h: 9.1 },
      // Central landscaped pedestrian andador (between North & South blocks)
      { x: -20.0, z: 0.0, kind: "jacaranda", h: 9.6 },
      { x: -10.0, z: 0.0, kind: "primavera", h: 8.8 },
      { x: 0.0, z: 0.0, kind: "jade", h: 9.0 },
      { x: 10.0, z: 0.0, kind: "jacaranda", h: 9.5 },
      { x: 20.0, z: 0.0, kind: "primavera", h: 8.9 },
      // Side banqueta pits
      { x: -26.8, z: -8.0, kind: "jade", h: 7.6 },
      { x: -26.8, z: 8.0, kind: "primavera", h: 8.2 },
      { x: 26.8, z: -8.0, kind: "jacaranda", h: 8.4 },
      { x: 26.8, z: 8.0, kind: "jade", h: 7.8 },
    ];

    treeLocations.forEach((t, idx) => {
      // Raised curbed tree pit border + dark soil bed strictly inside banqueta
      const pitS = 1.9;
      poolCurb.get(160).addBox(t.x, Y_BANQ + 0.09, t.z + pitS * 0.5, pitS + 0.16, 0.18, 0.16, cols.cantera);
      poolCurb.get(160).addBox(t.x, Y_BANQ + 0.09, t.z - pitS * 0.5, pitS + 0.16, 0.18, 0.16, cols.cantera);
      poolCurb.get(160).addBox(t.x - pitS * 0.5, Y_BANQ + 0.09, t.z, 0.16, 0.18, pitS, cols.cantera);
      poolCurb.get(160).addBox(t.x + pitS * 0.5, Y_BANQ + 0.09, t.z, 0.16, 0.18, pitS, cols.cantera);
      poolCurb.get(40).addBox(t.x, Y_BANQ + 0.04, t.z, pitS - 0.12, 0.08, pitS - 0.12, cols.soil);

      const canopyCol =
        t.kind === "jacaranda"
          ? cols.jacaranda
          : t.kind === "primavera"
            ? cols.primavera
            : cols.jade;

      poolBot.get(1200).addTreeCluster(
        t.x,
        Y_BANQ + 0.08,
        t.z,
        1,
        1.28,
        t.h,
        cols.parota,
        canopyCol,
        {
          seed: 710 + idx * 53,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: Y_BANQ,
        }
      );
    });

    // Low boxwood planter hedges flanking the central andador walkways
    for (const bx of [-15.0, -5.0, 5.0, 15.0]) {
      for (const bz of [-3.6, 3.6]) {
        poolCurb.get(48).addBox(bx, Y_BANQ + 0.22, bz, 3.4, 0.44, 0.9, cols.travertine);
        poolBot.get(120).addBox(bx, Y_BANQ + 0.52, bz, 3.1, 0.36, 0.65, cols.foliageLight);
      }
    }

    nodeMap.set(
      "OffAsphalt_TreePits_Jacaranda_Primavera",
      scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index })
    );
  }

  // Helper to build stepped facade block bays
  const southBays = [
    { x0: -25, x1: -15, z0: 7.0, z1: 29.4, h: 10.6, floors: 3, wall: cols.stuccoCream, accent: cols.terracotta },
    { x0: -15, x1: -5, z0: 6.5, z1: 30.0, h: 14.0, floors: 4, wall: cols.whiteElasto, accent: cols.stuccoWarm },
    { x0: -5, x1: 5, z0: 6.5, z1: 30.0, h: 15.8, floors: 5, wall: cols.stuccoCream, accent: cols.terracottaDeep, isCenter: true },
    { x0: 5, x1: 15, z0: 6.5, z1: 30.0, h: 12.6, floors: 4, wall: cols.stuccoWarm, accent: cols.terracotta },
    { x0: 15, x1: 25, z0: 7.2, z1: 29.2, h: 7.6, floors: 2, wall: cols.whiteElasto, accent: cols.cantera },
  ];

  const northBays = [
    { x0: -25, x1: -15, z0: -30.2, z1: -7.2, h: 8.2, floors: 2, wall: cols.whiteElasto, accent: cols.terracotta },
    { x0: -15, x1: -5, z0: -31.0, z1: -6.5, h: 14.2, floors: 4, wall: cols.stuccoWarm, accent: cols.cantera },
    { x0: -5, x1: 5, z0: -31.0, z1: -6.5, h: 15.8, floors: 5, wall: cols.stuccoCream, accent: cols.terracottaDeep },
    { x0: 5, x1: 15, z0: -30.6, z1: -6.5, h: 11.4, floors: 3, wall: cols.whiteElasto, accent: cols.terracotta },
    { x0: 15, x1: 25, z0: -30.2, z1: -7.0, h: 10.4, floors: 3, wall: cols.stuccoWarm, accent: cols.cantera },
  ];

  // =========================================================================
  // 5. South_Facade_Block_Stepped (with TRUE HOLLOW gap for entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matMasonry, "south_walls"),
      trim: createPrimPool(grp, matTerracotta, "south_trim_balc"),
      iron: createPrimPool(grp, matBronzeIron, "south_iron"),
      glass: createPrimPool(grp, matWarmGlass, "south_glass"),
    };

    for (let bi = 0; bi < southBays.length; bi++) {
      const b = southBays[bi];
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const floorH = b.h / b.floors;

      if (b.isCenter) {
        // Center bay split around hollow entrance_main vestibule:
        // Opening X in [-1.9, +1.9] (width 3.8m), Y in [0.16, 4.16] (height 4.0m), Z in [24.2, 30.0] (depth 5.8m)
        const rearD = 24.2 - b.z0;
        const rearCz = b.z0 + rearD * 0.5;
        // Solid rear body behind vestibule (Z: 6.5..24.2)
        pools.wall.get(120).addBox(cx, Y_BANQ + b.h * 0.5, rearCz, w, b.h, rearD, b.wall, { groundY: Y_BANQ });
        // Left & right ground-level piers flanking the hollow vestibule (Z: 24.2..30.0, Y: 0.16..4.16)
        const sideW = (w - 3.8) * 0.5; // 3.1m each
        pools.wall.get(120).addBox(b.x0 + sideW * 0.5, Y_BANQ + 2.0, 27.1, sideW, 4.0, 5.8, b.wall, { groundY: Y_BANQ });
        pools.wall.get(120).addBox(b.x1 - sideW * 0.5, Y_BANQ + 2.0, 27.1, sideW, 4.0, 5.8, b.wall, { groundY: Y_BANQ });
        // Upper mass above the open portal (Y: 4.16..Y_BANQ+b.h, Z: 24.2..30.0)
        const upperH = b.h - 4.0;
        pools.wall.get(120).addBox(cx, Y_BANQ + 4.0 + upperH * 0.5, 27.1, w, upperH, 5.8, b.wall, { groundY: Y_BANQ });
      } else {
        pools.wall.get(120).addBox(cx, Y_BANQ + b.h * 0.5, cz, w, b.h, d, b.wall, { groundY: Y_BANQ });
      }

      // Ground-floor stone base plinth (split on center bay so doorway stays clear!)
      if (!b.isCenter) {
        pools.wall.get(64).addBox(cx, Y_BANQ + 0.45, b.z1 + 0.04, w + 0.08, 0.9, 0.16, cols.cantera);
      } else {
        pools.wall.get(64).addBox(-3.45, Y_BANQ + 0.45, b.z1 + 0.04, 3.1, 0.9, 0.16, cols.cantera);
        pools.wall.get(64).addBox(3.45, Y_BANQ + 0.45, b.z1 + 0.04, 3.1, 0.9, 0.16, cols.cantera);
      }
      // Rear plinth
      pools.wall.get(64).addBox(cx, Y_BANQ + 0.45, b.z0 - 0.04, w + 0.08, 0.9, 0.16, cols.cantera);

      // Molded cornice profile along top edge of each bay (+Z and -Z)
      pools.wall.get(240).addCorniceProfile(b.x0, Y_BANQ + b.h - 0.35, b.z1 + 0.02, w, 0.42, null, cols.travertine, { axis: "x" });
      pools.wall.get(240).addCorniceProfile(b.x0, Y_BANQ + b.h - 0.35, b.z0 - 0.02, w, 0.42, null, cols.travertine, { axis: "x", flip: true });

      // Intermediate floor stringcourses (skipping doorway height on center bay!)
      for (let f = 1; f < b.floors; f++) {
        const sy = Y_BANQ + f * floorH;
        pools.trim.get(64).addBox(cx, sy, b.z1 + 0.09, w + 0.14, 0.16, 0.22, b.accent);
        pools.trim.get(64).addBox(cx, sy, b.z0 - 0.09, w + 0.14, 0.16, 0.22, b.accent);
      }

      // Ground-floor arched arcade bays flanking the center entrance
      if (bi === 1 || bi === 3) {
        pools.wall.get(480).addArcadeRow(b.x0 + 0.6, Y_BANQ, b.z1 + 0.38, 3, 2.93, 3.85, 0.55, 0.46, cols.cantera, {
          segs: 8,
          groundY: Y_BANQ,
        });
      }

      // Recessed windows & wrought-iron balconies on +Z and -Z faces
      for (let f = 0; f < b.floors; f++) {
        const wy = Y_BANQ + f * floorH + floorH * 0.54;
        const winCols = b.isCenter && f === 0 ? [] : [-3.1, 0.0, 3.1];
        for (let wi = 0; wi < winCols.length; wi++) {
          const wx = cx + winCols[wi];
          addRecessedWindow(pools, wx, wy, b.z1 + 0.04, 1.55, 1.85, "+Z", cols, {
            balcony: f >= 1 && (wi + f + bi) % 2 === 0,
            louvers: f >= 2 && wi === 1 && !b.isCenter,
            lit: (f + wi + bi) % 3 === 0,
          });
        }
        // Center bay ground floor side windows flanking the open entrance
        if (b.isCenter && f === 0) {
          addRecessedWindow(pools, -3.55, wy + 0.15, b.z1 + 0.04, 1.35, 1.95, "+Z", cols, { lit: true });
          addRecessedWindow(pools, 3.55, wy + 0.15, b.z1 + 0.04, 1.35, 1.95, "+Z", cols, { lit: true });
        }
        // Rear (-Z) courtyard windows facing central andador
        for (let wi = 0; wi < 3; wi++) {
          const wx = cx + (-3.1 + wi * 3.1);
          addRecessedWindow(pools, wx, wy, b.z0 - 0.04, 1.5, 1.75, "-Z", cols, {
            balcony: f >= 1 && wi === 1,
            lit: (f + wi + bi) % 4 === 1,
          });
        }
      }

      // End wall windows (-X on bay 0, +X on bay 4)
      if (bi === 0) {
        for (let f = 1; f < b.floors; f++) {
          const wy = Y_BANQ + f * floorH + floorH * 0.54;
          for (const wz of [12.0, 18.2, 24.4]) {
            addRecessedWindow(pools, b.x0 - 0.04, wy, wz, 1.4, 1.65, "-X", cols, {
              balcony: wz === 18.2,
              lit: f % 2 === 0,
            });
          }
        }
      }
      if (bi === southBays.length - 1) {
        for (let f = 1; f < b.floors; f++) {
          const wy = Y_BANQ + f * floorH + floorH * 0.54;
          for (const wz of [12.4, 18.2, 24.0]) {
            addRecessedWindow(pools, b.x1 + 0.04, wy, wz, 1.4, 1.65, "+X", cols, {
              balcony: wz === 18.2,
              lit: f % 2 === 1,
            });
          }
        }
      }
    }

    nodeMap.set(
      "South_Facade_Block_Stepped",
      scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index })
    );
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN walkable vestibule on +Z facade at Z = +30.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matMasonry, "ent_cantera_jambs");
    const poolTrim = createPrimPool(grp, matTerracotta, "ent_parota_marquee");
    const poolIron = createPrimPool(grp, matBronzeIron, "ent_bronze_doors");
    const poolGlass = createPrimPool(grp, matWarmGlass, "ent_glass_panels");
    const poolOled = createPrimPool(grp, matWarmOled, "ent_amber_cove");

    // Walkable clear opening: X in [-1.9, +1.9] (3.8m), Y in [0.16, 4.16] (4.0m), Z in [24.2, 30.0] (5.8m)
    // Interior travertine vestibule floor
    poolStone.get(40).addBox(0, Y_BANQ + 0.015, 27.2, 4.0, 0.03, 6.0, cols.travertine);
    // Left & right interior vestibule wall linings + sculpted exterior cantera jambs
    for (const side of [-1, 1]) {
      const jx = side * 2.02;
      poolStone.get(64).addBox(jx, Y_BANQ + 2.05, 27.1, 0.24, 4.1, 5.8, cols.stuccoCream);
      poolStone.get(64).addBox(side * 2.08, Y_BANQ + 2.15, 30.12, 0.36, 4.3, 0.34, cols.cantera);
      // Warm parota interior acoustic slats inside vestibule
      for (let s = 0; s < 5; s++) {
        poolTrim.get(32).addBox(side * 1.88, Y_BANQ + 2.0, 25.0 + s * 1.0, 0.05, 3.6, 0.14, cols.parota);
      }
      // Open sliding bronze & amber-glass lobby doors parked cleanly along interior side jambs
      poolIron.get(48).addBox(side * 1.72, Y_BANQ + 1.55, 29.2, 0.08, 3.0, 1.35, cols.bronze);
      poolGlass.get(32).addBox(side * 1.72, Y_BANQ + 1.55, 29.2, 0.04, 2.7, 1.12, cols.glass);
    }
    // Vestibule ceiling coffer above Y = 4.16 (does not obstruct walking clearance!)
    poolStone.get(48).addBox(0, Y_BANQ + 4.08, 27.1, 4.2, 0.16, 5.8, cols.whiteElasto);
    // Rear lobby accent feature wall at Z = 24.25
    poolTrim.get(48).addBox(0, Y_BANQ + 2.05, 24.26, 3.9, 4.0, 0.12, cols.parota);
    poolOled.get(40).addBox(0, Y_BANQ + 3.2, 24.34, 2.2, 0.18, 0.06, cols.amberGlow);

    // Exterior projecting bronze & parota canopy marquee (Y: 4.18..4.56, Z: 29.9..32.1)
    poolIron.get(64).addBox(0, Y_BANQ + 4.26, 31.0, 5.2, 0.24, 2.2, cols.steelDark);
    poolTrim.get(48).addBox(0, Y_BANQ + 4.12, 30.95, 4.8, 0.08, 1.95, cols.parotaLight);
    // Warm recessed OLED cove light strips under marquee & inside vestibule ceiling
    poolOled.get(40).addBox(0, Y_BANQ + 4.07, 31.4, 3.8, 0.05, 0.14, cols.amberGlow);
    poolOled.get(40).addBox(0, Y_BANQ + 3.98, 27.4, 2.4, 0.04, 0.14, cols.amberGlow);
    // Diagonal bronze tension rods supporting marquee
    for (const side of [-2.1, 2.1]) {
      poolIron.get(40).addTube(
        [
          [side, Y_BANQ + 4.38, 31.8],
          [side, Y_BANQ + 5.65, 30.08],
        ],
        0.04,
        6,
        cols.bronze
      );
    }
    // Exterior brass address transom plaque above marquee
    poolIron.get(40).addBox(0, Y_BANQ + 4.95, 30.14, 3.6, 0.62, 0.14, cols.jade);
    poolOled.get(40).addBox(0, Y_BANQ + 4.95, 30.22, 2.9, 0.12, 0.04, cols.amberGlow);

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matMasonry, "north_walls"),
      trim: createPrimPool(grp, matTerracotta, "north_trim_balc"),
      iron: createPrimPool(grp, matBronzeIron, "north_iron"),
      glass: createPrimPool(grp, matWarmGlass, "north_glass"),
    };

    for (let bi = 0; bi < northBays.length; bi++) {
      const b = northBays[bi];
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const floorH = b.h / b.floors;

      pools.wall.get(120).addBox(cx, Y_BANQ + b.h * 0.5, cz, w, b.h, d, b.wall, { groundY: Y_BANQ });
      // Stone base plinths
      pools.wall.get(64).addBox(cx, Y_BANQ + 0.45, b.z1 + 0.04, w + 0.08, 0.9, 0.16, cols.cantera);
      pools.wall.get(64).addBox(cx, Y_BANQ + 0.45, b.z0 - 0.04, w + 0.08, 0.9, 0.16, cols.cantera);
      // Molded cornice profile
      pools.wall.get(240).addCorniceProfile(b.x0, Y_BANQ + b.h - 0.35, b.z1 + 0.02, w, 0.42, null, cols.travertine, { axis: "x" });
      pools.wall.get(240).addCorniceProfile(b.x0, Y_BANQ + b.h - 0.35, b.z0 - 0.02, w, 0.42, null, cols.travertine, { axis: "x", flip: true });
      // Floor stringcourses
      for (let f = 1; f < b.floors; f++) {
        const sy = Y_BANQ + f * floorH;
        pools.trim.get(64).addBox(cx, sy, b.z1 + 0.09, w + 0.14, 0.16, 0.22, b.accent);
        pools.trim.get(64).addBox(cx, sy, b.z0 - 0.09, w + 0.14, 0.16, 0.22, b.accent);
      }
      // Ground-floor arched arcade facing central andador
      if (bi === 2) {
        pools.wall.get(480).addArcadeRow(b.x0 + 0.6, Y_BANQ, b.z1 + 0.38, 3, 2.93, 3.8, 0.55, 0.46, cols.cantera, {
          segs: 8,
          groundY: Y_BANQ,
        });
      }
      // Recessed windows & balconies
      for (let f = 0; f < b.floors; f++) {
        const wy = Y_BANQ + f * floorH + floorH * 0.54;
        for (let wi = 0; wi < 3; wi++) {
          const wx = cx + (-3.1 + wi * 3.1);
          addRecessedWindow(pools, wx, wy, b.z1 + 0.04, 1.5, 1.8, "+Z", cols, {
            balcony: f >= 1 && (wi + f) % 2 === 0,
            louvers: f >= 2 && wi === 2 && bi % 2 === 1,
            lit: (f + wi + bi) % 3 === 1,
          });
          addRecessedWindow(pools, wx, wy, b.z0 - 0.04, 1.5, 1.8, "-Z", cols, {
            balcony: f >= 1 && wi === 1,
            lit: (f + wi + bi) % 4 === 2,
          });
        }
      }
      // Side wall windows
      if (bi === 0) {
        for (let f = 1; f < b.floors; f++) {
          const wy = Y_BANQ + f * floorH + floorH * 0.54;
          for (const wz of [-24.0, -18.5, -13.0]) {
            addRecessedWindow(pools, b.x0 - 0.04, wy, wz, 1.4, 1.65, "-X", cols, { lit: f % 2 === 0 });
          }
        }
      }
      if (bi === northBays.length - 1) {
        for (let f = 1; f < b.floors; f++) {
          const wy = Y_BANQ + f * floorH + floorH * 0.54;
          for (const wz of [-24.0, -18.5, -13.0]) {
            addRecessedWindow(pools, b.x1 + 0.04, wy, wz, 1.4, 1.65, "+X", cols, { lit: f % 2 === 1 });
          }
        }
      }
    }

    nodeMap.set(
      "North_Facade_Block_Stepped",
      scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index })
    );
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (parapets, tile roofs, skylights, solar, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolWall = createPrimPool(grp, matMasonry, "azotea_parapets");
    const poolTile = createPrimPool(grp, matTerracotta, "azotea_teja_roofs");
    const poolMetal = createPrimPool(grp, matBronzeIron, "azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azotea_skylights");

    const allBays = [...southBays, ...northBays];
    allBays.forEach((b, idx) => {
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.z0 + b.z1) * 0.5;
      const w = b.x1 - b.x0;
      const d = b.z1 - b.z0;
      const roofY = Y_BANQ + b.h;
      const parapetH = 0.95;

      // White elastomeric waterproofed azotea deck
      poolWall.get(40).addBox(cx, roofY + 0.08, cz, w - 0.3, 0.16, d - 0.3, cols.whiteElasto);

      // Perimeter parapet walls with travertine coping caps
      const pt = 0.28;
      poolWall.get(40).addBox(cx, roofY + parapetH * 0.5, b.z1 - pt * 0.5, w, parapetH, pt, b.wall);
      poolWall.get(40).addBox(cx, roofY + parapetH * 0.5, b.z0 + pt * 0.5, w, parapetH, pt, b.wall);
      poolWall.get(40).addBox(b.x0 + pt * 0.5, roofY + parapetH * 0.5, cz, pt, parapetH, d, b.wall);
      poolWall.get(40).addBox(b.x1 - pt * 0.5, roofY + parapetH * 0.5, cz, pt, parapetH, d, b.wall);
      // Coping caps
      poolWall.get(40).addBox(cx, roofY + parapetH + 0.04, b.z1 - pt * 0.5, w + 0.1, 0.08, pt + 0.12, cols.travertine);
      poolWall.get(40).addBox(cx, roofY + parapetH + 0.04, b.z0 + pt * 0.5, w + 0.1, 0.08, pt + 0.12, cols.travertine);
      poolWall.get(40).addBox(b.x0 + pt * 0.5, roofY + parapetH + 0.04, cz, pt + 0.12, 0.08, d + 0.1, cols.travertine);
      poolWall.get(40).addBox(b.x1 - pt * 0.5, roofY + parapetH + 0.04, cz, pt + 0.12, 0.08, d + 0.1, cols.travertine);

      // Pitched terracotta clay-tile accent roof pavilions on selected stepped bays
      if (idx % 2 === 0 && !b.isCenter) {
        poolTile.get(1000).addPitchedTileRoof(cx, roofY + 0.16, cz - d * 0.16, w * 0.68, 1.35, d * 0.36, cols.terracotta, {
          ribCols: 5,
          groundY: roofY,
        });
      }

      // Skylight monitor on roof deck
      addSkylightMonitor(poolMetal, poolGlass, cx, roofY + 0.16, cz + d * 0.18, 3.4, 2.4, 0.92, cols);

      // Solar water heaters
      addSolarHeater(poolMetal, poolGlass, cx - 2.4, roofY + 0.16, cz + d * 0.02, 0.0, cols);
      if (b.floors >= 3) {
        addSolarHeater(poolMetal, poolGlass, cx + 2.4, roofY + 0.16, cz + d * 0.02, 0.0, cols);
      }

      // Raised tinaco water cisterns
      addTinaco(poolWall, cx - 3.0, roofY + 0.16, cz - d * 0.32, cols);
      if (b.floors >= 4) {
        addTinaco(poolWall, cx - 1.5, roofY + 0.16, cz - d * 0.32, cols);
      }

      // Screened HVAC condenser enclosures
      addScreenedHvac(poolWall, poolMetal, cx + 2.1, roofY + 0.16, cz - d * 0.3, 2.9, 1.25, 1.7, cols);
    });

    nodeMap.set(
      "Terracotta_White_Azoteas_Parapets",
      scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index })
    );
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matBronzeIron, "lamps_bollards_metal");
    const poolWood = createPrimPool(grp, matTerracotta, "benches_wood");
    const poolOled = createPrimPool(grp, matWarmOled, "lamps_oled_glow");
    const poolSign = createPrimPool(grp, matMasonry, "street_signage");

    // Classic streetlamp standards along Av. Juan Palomar y Arias (+Z), rear street (-Z), and central andador
    const lampCoords = [
      [-21, 35.1], [-9, 35.1], [9, 35.1], [21, 35.1],
      [-21, -36.1], [-7, -36.1], [7, -36.1], [21, -36.1],
      [-15, -2.1], [0, -2.1], [15, -2.1],
      [-15, 2.1], [0, 2.1], [15, 2.1],
    ];
    for (const [lx, lz] of lampCoords) {
      addStreetLamp(poolMetal, poolOled, lx, Y_BANQ, lz, cols);
    }

    // Protective illuminated bollards around corners and entrance_main plaza
    const bollardCoords = [
      [-25.4, 35.3], [-24.1, 35.3], [24.1, 35.3], [25.4, 35.3],
      [-3.8, 34.9], [-2.5, 34.9], [2.5, 34.9], [3.8, 34.9],
      [-25.4, -36.3], [25.4, -36.3],
    ];
    for (const [bx, bz] of bollardCoords) {
      addBollard(poolMetal, poolOled, bx, Y_BANQ, bz, cols);
    }

    // Pedestrian hardwood-and-iron benches on the central andador and +Z forecourt
    const benches = [
      { x: -15, z: -0.2, yaw: 0 },
      { x: -5, z: -0.2, yaw: 0 },
      { x: 5, z: -0.2, yaw: 0 },
      { x: 15, z: -0.2, yaw: 0 },
      { x: -15.5, z: 32.0, yaw: 0 },
      { x: 15.5, z: 32.0, yaw: 0 },
    ];
    for (const bn of benches) {
      addBench(poolWood, poolMetal, bn.x, Y_BANQ, bn.z, bn.yaw, cols);
    }

    // Corner street monolith signage for Av. Juan Palomar y Arias (#2D6A4F jade accent, zero-blue!)
    for (const sx of [-24.8, 24.8]) {
      poolSign.get(40).addBox(sx, Y_BANQ + 1.15, 34.5, 0.72, 2.3, 0.24, cols.darkSlate);
      poolSign.get(40).addBox(sx, Y_BANQ + 1.85, 34.63, 0.62, 0.48, 0.04, cols.jade);
      poolOled.get(32).addBox(sx, Y_BANQ + 1.85, 34.66, 0.50, 0.08, 0.02, cols.amberGlow);
      poolSign.get(40).addBox(sx, Y_BANQ + 0.14, 34.5, 0.92, 0.28, 0.42, cols.cantera);
    }

    nodeMap.set(
      "Streetlamps_Bollards_Signage",
      scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index })
    );
  }

  // Build non-root child node list without duplicating rootName
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = [...nonRootParts];
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }

  const orderedChildren = childPartNames.map((partName) => {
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
      localZ: SOUTH_FRONT_Z,
      widthM: 3.8,
      heightM: 4.0,
      hollowDepthM: 5.8,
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
    parts: [rootName, ...childPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC71();
