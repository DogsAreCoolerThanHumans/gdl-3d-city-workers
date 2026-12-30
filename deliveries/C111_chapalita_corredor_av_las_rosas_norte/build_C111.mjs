#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C111
 * Chapalita Corredor Av Las Rosas Norte (Guadalajara, Jalisco)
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
const SHARD_ID = "C111";
const BUILDER_NAME = "build_C111.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. de las Rosas";
const STREET_AZIMUTH_DEG = 22.0;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.entries ?? []);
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

/**
 * Adds a recessed window bay (outer frame, sill, lintel, glass pane, inner mullions)
 * on a facade aligned along +Z, -Z, +X, or -X.
 */
function addRecessedWindow(pools, cx, cy, cz, w, h, facing, cols, opts = {}) {
  const { poolTrim, poolGlass, poolIron } = pools;
  const { colTrim, colGlass, colIron } = cols;
  const depth = opts.depth ?? 0.22;
  const hasBalcony = Boolean(opts.balcony);
  const yaw = facing === "+Z" ? 0 : facing === "-Z" ? Math.PI : facing === "+X" ? -Math.PI * 0.5 : Math.PI * 0.5;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cos + lz * sin, cy + ly, cz - lx * sin + lz * cos];

  const mbT = poolTrim.get(180);
  const mbG = poolGlass.get(32);
  const frameW = 0.14;
  const sillH = 0.12;
  const sillD = 0.24;

  // Glass recessed slightly behind wall plane
  const gp = xf(0, 0, -depth * 0.35);
  mbG.addBox(gp[0], gp[1], gp[2], w - frameW * 1.4, h - frameW * 1.4, 0.05, colGlass, { yaw, groundY: 0.16 });

  // Outer stone surround (left, right, top lintel, bottom sill)
  const lp = xf(-(w * 0.5 - frameW * 0.5), 0, depth * 0.18);
  const rp = xf(w * 0.5 - frameW * 0.5, 0, depth * 0.18);
  const tp = xf(0, h * 0.5 + 0.06, depth * 0.28);
  const bp = xf(0, -(h * 0.5 + sillH * 0.45), sillD * 0.5);
  mbT.addBox(lp[0], lp[1], lp[2], frameW, h, depth * 0.72, colTrim, { yaw, groundY: 0.16 });
  mbT.addBox(rp[0], rp[1], rp[2], frameW, h, depth * 0.72, colTrim, { yaw, groundY: 0.16 });
  mbT.addBox(tp[0], tp[1], tp[2], w + 0.24, 0.20, depth * 0.95, shadeColor(colTrim, 1.04), { yaw, groundY: 0.16 });
  mbT.addBox(bp[0], bp[1], bp[2], w + 0.28, sillH, sillD, shadeColor(colTrim, 0.92), { yaw, groundY: 0.16 });

  // Mullions
  const mbI = poolIron.get(160);
  const mVP = xf(0, 0, -depth * 0.15);
  const mHP = xf(0, h * 0.12, -depth * 0.15);
  mbI.addBox(mVP[0], mVP[1], mVP[2], 0.045, h - frameW * 1.4, 0.06, colIron, { yaw, groundY: 0.16 });
  mbI.addBox(mHP[0], mHP[1], mHP[2], w - frameW * 1.4, 0.045, 0.06, colIron, { yaw, groundY: 0.16 });

  // Optional wrought-iron Chapalita balcony
  if (hasBalcony) {
    const balW = w + 0.44;
    const balD = 0.72;
    const balY = -(h * 0.5 + 0.08);
    const slabP = xf(0, balY, balD * 0.5);
    mbT.addBox(slabP[0], slabP[1], slabP[2], balW, 0.14, balD, shadeColor(colTrim, 0.94), { yaw, groundY: 0.16 });

    // Corbel brackets under slab
    for (const bx of [-balW * 0.36, balW * 0.36]) {
      const corP = xf(bx, balY - 0.18, balD * 0.34);
      mbT.addBox(corP[0], corP[1], corP[2], 0.14, 0.24, balD * 0.62, shadeColor(colTrim, 0.88), { yaw, groundY: 0.16 });
    }

    // Wrought-iron top & bottom rails + vertical balusters
    const railH = 0.92;
    const railTopF = xf(0, balY + railH, balD - 0.06);
    const railBotF = xf(0, balY + 0.14, balD - 0.06);
    mbI.addBox(railTopF[0], railTopF[1], railTopF[2], balW - 0.06, 0.055, 0.055, colIron, { yaw, groundY: 0.16 });
    mbI.addBox(railBotF[0], railBotF[1], railBotF[2], balW - 0.06, 0.045, 0.045, colIron, { yaw, groundY: 0.16 });

    const sideX = balW * 0.5 - 0.04;
    for (const sx of [-sideX, sideX]) {
      const srTop = xf(sx, balY + railH, balD * 0.5);
      const srBot = xf(sx, balY + 0.14, balD * 0.5);
      mbI.addBox(srTop[0], srTop[1], srTop[2], 0.05, 0.055, balD - 0.08, colIron, { yaw, groundY: 0.16 });
      mbI.addBox(srBot[0], srBot[1], srBot[2], 0.05, 0.045, balD - 0.08, colIron, { yaw, groundY: 0.16 });
    }

    const nBars = Math.max(5, Math.round(balW / 0.22));
    for (let i = 0; i <= nBars; i++) {
      const lx = -sideX + (i / nBars) * (balW - 0.08);
      const bpBar = xf(lx, balY + railH * 0.5 + 0.04, balD - 0.06);
      mbI.addBox(bpBar[0], bpBar[1], bpBar[2], 0.028, railH - 0.10, 0.028, colIron, { yaw, groundY: 0.16 });
    }
  }
}

/**
 * Adds a sculpted rooftop assembly (parapet, coping, skylight, solar heater, tinaco, HVAC)
 * onto an individual stepped building top at roofY.
 */
function addAzoteaDetail(pools, cx, cz, w, d, roofY, idx, cols) {
  const { poolStucco, poolTerra, poolMetal, poolGlass } = pools;
  const { colIvory, colTerra, colSand, colSteel, colBronze, colGlass, colDark } = cols;

  // Elastomeric white/ivory waterproof deck inset slightly inside parapet
  const mbS = poolStucco.get(80);
  mbS.addBox(cx, roofY + 0.06, cz, w - 0.4, 0.12, d - 0.4, shadeColor(colIvory, 0.96), { groundY: roofY });

  // 4-sided parapet wall + molded coping
  const pH = 0.85 + (idx % 2) * 0.22;
  const pT = 0.34;
  const mbT = poolTerra.get(180);
  mbT.addBox(cx, roofY + pH * 0.5, cz + d * 0.5 - pT * 0.5, w, pH, pT, colIvory, { groundY: roofY });
  mbT.addBox(cx, roofY + pH * 0.5, cz - d * 0.5 + pT * 0.5, w, pH, pT, colIvory, { groundY: roofY });
  mbT.addBox(cx + w * 0.5 - pT * 0.5, roofY + pH * 0.5, cz, pT, pH, d - pT * 2, colIvory, { groundY: roofY });
  mbT.addBox(cx - w * 0.5 + pT * 0.5, roofY + pH * 0.5, cz, pT, pH, d - pT * 2, colIvory, { groundY: roofY });

  // Terracotta coping cap
  const copCol = idx % 2 === 0 ? colTerra : colSand;
  mbT.addBox(cx, roofY + pH + 0.07, cz + d * 0.5 - pT * 0.5, w + 0.12, 0.14, pT + 0.14, copCol, { groundY: roofY });
  mbT.addBox(cx, roofY + pH + 0.07, cz - d * 0.5 + pT * 0.5, w + 0.12, 0.14, pT + 0.14, copCol, { groundY: roofY });
  mbT.addBox(cx + w * 0.5 - pT * 0.5, roofY + pH + 0.07, cz, pT + 0.14, 0.14, d - pT * 1.4, copCol, { groundY: roofY });
  mbT.addBox(cx - w * 0.5 + pT * 0.5, roofY + pH + 0.07, cz, pT + 0.14, 0.14, d - pT * 1.4, copCol, { groundY: roofY });

  // Front pitched barrel-tile accent eave (teja de barro) on alternating buildings
  if (idx % 2 === 0) {
    const eaveD = Math.min(3.4, d * 0.28);
    poolTerra.get(1800).addPitchedTileRoof(
      cx,
      roofY + pH + 0.04,
      cz + d * 0.5 - eaveD * 0.5,
      w * 0.92,
      0.85,
      eaveD,
      colTerra,
      { ridgeAlong: "x", singleSlope: false, tilePitch: 0.52, maxCourses: 16, overhang: 0.25, groundY: roofY }
    );
  }

  // Framed skylight (domo)
  const skyW = Math.min(3.0, w * 0.34);
  const skyD = Math.min(2.6, d * 0.24);
  const skyX = cx - w * 0.16;
  const skyZ = cz - d * 0.08;
  mbS.addBox(skyX, roofY + 0.26, skyZ, skyW + 0.28, 0.28, skyD + 0.28, shadeColor(colIvory, 0.90), { groundY: roofY });
  poolGlass.get(40).addBox(skyX, roofY + 0.44, skyZ, skyW, 0.10, skyD, colGlass, { groundY: roofY });
  const mbM = poolMetal.get(240);
  for (let i = -1; i <= 1; i++) {
    mbM.addBox(skyX + i * skyW * 0.26, roofY + 0.50, skyZ, 0.05, 0.06, skyD + 0.04, colDark, { groundY: roofY });
  }

  // Elevated tinaco water tank on steel/masonry cradle
  const tx = cx + w * 0.26;
  const tz = cz - d * 0.22;
  mbM.addBox(tx, roofY + 0.34, tz, 1.05, 0.52, 1.05, colDark, { groundY: roofY });
  poolMetal.get(320).addLathe(
    tx,
    roofY + 0.60,
    tz,
    [[0.46, 0], [0.50, 0.38], [0.46, 0.72], [0.49, 1.02], [0.22, 1.24], [0.0, 1.28]],
    14,
    idx % 2 === 0 ? colDark : colBronze,
    { groundY: roofY + 0.55 }
  );

  // Solar water heater rack (collector + cylindrical thermal tank)
  const sx = cx + w * 0.22;
  const sz = cz + d * 0.10;
  mbM.addBox(sx - 0.55, roofY + 0.34, sz, 0.07, 0.48, 0.07, colSteel, { groundY: roofY });
  mbM.addBox(sx + 0.55, roofY + 0.34, sz, 0.07, 0.48, 0.07, colSteel, { groundY: roofY });
  mbM.addCylinder(sx - 0.65, roofY + 0.88, sz - 0.32, 0.18, 0.18, 1.30, 10, colSteel, { groundY: roofY });
  // Angled collector frame
  mbM.addBox(sx, roofY + 0.52, sz + 0.12, 1.36, 0.08, 1.18, colDark, { groundY: roofY });

  // Screened HVAC unit enclosure
  const hx = cx - w * 0.24;
  const hz = cz + d * 0.14;
  mbM.addBox(hx, roofY + 0.44, hz, 1.50, 0.66, 1.10, shadeColor(colSteel, 0.90), { groundY: roofY });
  mbM.addBox(hx, roofY + 0.79, hz, 1.62, 0.07, 1.22, colDark, { groundY: roofY });
  mbM.addCylinder(hx - 0.32, roofY + 0.80, hz, 0.26, 0.26, 0.08, 12, colDark, { groundY: roofY });
  mbM.addCylinder(hx + 0.32, roofY + 0.80, hz, 0.26, 0.26, 0.08, 12, colDark, { groundY: roofY });
}

function buildC111() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C111_Chapalita_Corredor_Av_Las_Rosas_Norte");

  // Warm Zero-Blue Chapalita / Av. de las Rosas PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Las_Rosas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matMasonry = scene.addMaterial("Fachadas_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Parota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Strict Zero-Blue Palette anchored on WORK_QUEUE.json paletteHexes
  const colIvory = hexToLinear("#EAE1D2");
  const colSand = hexToLinear("#C8B398");
  const colTerra = hexToLinear("#8A5A3B");
  const colAsphalt = hexToLinear("#46423D");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colCantera = hexToLinear("#D9C4A4");
  const colStuccoWarm = hexToLinear("#E6D4BC");
  const colStuccoRose = hexToLinear("#C98E72");
  const colStuccoOchre = hexToLinear("#D4A96A");
  const colStuccoCream = hexToLinear("#F1E8DA");
  const colBrick = hexToLinear("#A8583B");
  const colIron = hexToLinear("#26221F");
  const colBronze = hexToLinear("#9A6B3E");
  const colSteel = hexToLinear("#6C635A");
  const colBark = hexToLinear("#4E3524");
  // Warm dusty-plum Jacaranda variant (strictly warm, zero cool-blue/cyan) & golden Primavera
  const colJacarandaWarm = hexToLinear("#9B6B7F");
  const colPrimaveraGold = hexToLinear("#E8A534");
  const colFicusLeaf = hexToLinear("#3B7452");
  const colConcrete = hexToLinear("#CFC6B8");
  const colCobble = hexToLinear("#5C5249");
  const colGlass = hexToLinear("#6E5844");

  const nodeMap = new Map();

  // Exact Spatial Layout matching dimensionsM (68 x 18 x 92 m):
  //   X in [-34.0, +34.0] (68.0m), Z in [-46.0, +46.0] (92.0m), minY = 0.0000m
  //   Av. de las Rosas (+Z boulevard): Z in [+32.0, +46.0]
  //   North cross-street (-Z): Z in [-46.0, -34.0]
  //   East/West side lanes: X in [-34.0, -29.0] and [+29.0, +34.0]
  //   Raised 0.160m banquetas: X in [-29.0, +29.0], Z in [-34.0, +32.0]
  //   Central pedestrian plaza / passage: Z in [-4.5, +4.5]
  //   South_Facade_Block_Stepped: X in [-24.5, +24.5], Z in [+4.5, +24.0] (+Z facade at Z=+24.00)
  //   North_Facade_Block_Stepped: X in [-24.5, +24.5], Z in [-28.0, -4.5]
  //   entrance_main: centered at (localX=0, localZ=+24.0), width=3.60m, height=3.94m, depth=6.40m

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadbed Y=0.0 + 0.16m banquetas + beveled curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "rosas_asphalt_roadbed");
    const poolCurb = createPrimPool(grp, matConcrete, "chapalita_banqueta_016m");
    const poolMark = createPrimPool(grp, matMasonry, "rosas_crosswalk_markings");

    // Full parcel asphalt base cleanly grounded at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.007, 0, 68.0, 0.014, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Av. de las Rosas (+Z avenue, Z in [+32.0, +46.0]) with subtle cobblestone curb apron
    addParametricPatch(
      poolRoad,
      68,
      14,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 32.0 + v * 14.0;
        const crown = 0.032 * Math.sin(v * Math.PI);
        return [x, 0.014 + crown, z];
      },
      (u, v) => (v < 0.14 || v > 0.86 ? colCobble : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 4 }
    );

    // Crowned North cross-street (-Z, Z in [-46.0, -34.0])
    addParametricPatch(
      poolRoad,
      68,
      12,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -46.0 + v * 12.0;
        const crown = 0.026 * Math.sin(v * Math.PI);
        return [x, 0.014 + crown, z];
      },
      (u, v) => (v < 0.14 || v > 0.86 ? colCobble : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 3 }
    );

    // Warm ivory crosswalk bars across Av. de las Rosas at East & West corners + mid-block dashes
    const mbMk = poolMark.get(400);
    for (const cx of [-26.0, 26.0]) {
      for (let i = 0; i < 8; i++) {
        const z = 33.4 + i * 1.6;
        mbMk.addBox(cx, 0.046, z, 3.2, 0.016, 0.56, colIvory, { groundY: 0.0 });
      }
    }
    for (let x = -22.0; x <= 22.0; x += 6.0) {
      mbMk.addBox(x, 0.050, 39.0, 2.8, 0.014, 0.22, colAmber, { groundY: 0.0 });
    }
    for (let x = -22.0; x <= 22.0; x += 6.0) {
      mbMk.addBox(x, 0.044, -40.0, 2.8, 0.014, 0.22, colIvory, { groundY: 0.0 });
    }

    // Raised 0.16m continuous banquetas (South island, North island, Central plaza)
    const mbC = poolCurb.get(400);
    // Main continuous slab X in [-29.0, +29.0], Z in [-34.0, +32.0], top at Y = 0.160m
    mbC.addBox(0, 0.08, -1.0, 58.0, 0.16, 66.0, colConcrete, { groundY: 0.0 });

    // Beveled concrete curb lip stones around all 4 perimeters (0.28m wide, slight chamfered step)
    const curbSegments = 24;
    const segX = 54.0 / curbSegments;
    for (let i = 0; i < curbSegments; i++) {
      const lx = -27.0 + (i + 0.5) * segX;
      const tint = i % 2 === 0 ? 1.02 : 0.96;
      // +Z Av. de las Rosas curb
      mbC.addBox(lx, 0.09, 32.08, segX - 0.03, 0.14, 0.22, shadeColor(colConcrete, tint), { groundY: 0.0 });
      mbC.addBox(lx, 0.165, 31.94, segX - 0.03, 0.024, 0.34, shadeColor(colCantera, tint), { groundY: 0.16 });
      // -Z North cross-street curb
      mbC.addBox(lx, 0.09, -34.08, segX - 0.03, 0.14, 0.22, shadeColor(colConcrete, tint), { groundY: 0.0 });
      mbC.addBox(lx, 0.165, -33.94, segX - 0.03, 0.024, 0.34, shadeColor(colCantera, tint), { groundY: 0.16 });
    }
    const segZ = 62.0 / 26;
    for (let j = 0; j < 26; j++) {
      const lz = -32.0 + (j + 0.5) * segZ;
      const tint = j % 2 === 0 ? 1.02 : 0.96;
      // +X curb
      mbC.addBox(29.08, 0.09, lz, 0.22, 0.14, segZ - 0.03, shadeColor(colConcrete, tint), { groundY: 0.0 });
      mbC.addBox(28.94, 0.165, lz, 0.34, 0.024, segZ - 0.03, shadeColor(colCantera, tint), { groundY: 0.16 });
      // -X curb
      mbC.addBox(-29.08, 0.09, lz, 0.22, 0.14, segZ - 0.03, shadeColor(colConcrete, tint), { groundY: 0.0 });
      mbC.addBox(-28.94, 0.165, lz, 0.34, 0.024, segZ - 0.03, shadeColor(colCantera, tint), { groundY: 0.16 });
    }

    // Subtle scored concrete expansion-grid tiles along the Av. de las Rosas front promenade
    for (let x = -26.0; x <= 26.0; x += 4.0) {
      mbC.addBox(x, 0.166, 28.0, 0.06, 0.012, 7.6, shadeColor(colAsphalt, 1.15), { groundY: 0.16 });
    }
    // Central pedestrian passage warm cantera runner pavers (Z in [-4.5, +4.5])
    for (let x = -26.0; x <= 26.0; x += 3.2) {
      mbC.addBox(x, 0.166, 0.0, 2.8, 0.016, 4.2, shadeColor(colCantera, (Math.round(x) % 2 === 0 ? 1.02 : 0.95)), { groundY: 0.16 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (Yellow tactile truncated-dome ramps at corners)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "tactile_ramp_concrete");
    const poolPad = createPrimPool(grp, matTerracotta, "tactile_yellow_domes");

    const corners = [
      { x: -27.2, z: 30.8, yaw: 0.0 },
      { x: 27.2, z: 30.8, yaw: 0.0 },
      { x: -27.2, z: -32.8, yaw: Math.PI },
      { x: 27.2, z: -32.8, yaw: Math.PI },
      { x: -27.8, z: 0.0, yaw: -Math.PI * 0.5 },
      { x: 27.8, z: 0.0, yaw: Math.PI * 0.5 },
    ];

    for (const c of corners) {
      const cos = Math.cos(c.yaw);
      const sin = Math.sin(c.yaw);
      const xf = (lx, ly, lz) => [c.x + lx * cos + lz * sin, ly, c.z - lx * sin + lz * cos];

      // Sloped concrete ramp bed descending from 0.16m down to roadbed
      const pBL = xf(-1.1, 0.16, -0.8);
      const pBR = xf(1.1, 0.16, -0.8);
      const pFR = xf(1.1, 0.02, 1.3);
      const pFL = xf(-1.1, 0.02, 1.3);
      poolRamp.get(16).addFlatQuad(pFL, pFR, pBR, pBL, shadeColor(colConcrete, 0.94), { groundY: 0.0 });

      // Flared curb cheek triangles (as non-degenerate narrow quads)
      const mbR = poolRamp.get(64);
      const fL = xf(-1.32, 0.09, 0.25);
      const fR = xf(1.32, 0.09, 0.25);
      mbR.addBox(fL[0], fL[1], fL[2], 0.36, 0.14, 1.9, colConcrete, { yaw: c.yaw, groundY: 0.0 });
      mbR.addBox(fR[0], fR[1], fR[2], 0.36, 0.14, 1.9, colConcrete, { yaw: c.yaw, groundY: 0.0 });

      // Amber-yellow tactile warning strip + truncated domes
      const padP = xf(0, 0.168, -0.25);
      poolPad.get(32).addBox(padP[0], padP[1], padP[2], 2.0, 0.018, 0.68, colAmber, { yaw: c.yaw, groundY: 0.16 });
      const mbP = poolPad.get(800);
      for (let ix = -4; ix <= 4; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const dp = xf(ix * 0.20, 0.178, -0.25 + iz * 0.20);
          mbP.addCylinder(dp[0], dp[1], dp[2], 0.032, 0.024, 0.020, 6, shadeColor(colAmber, 1.06), { groundY: 0.16 });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 curb-cut cochera aprons with drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "driveway_apron_slab");
    const poolIron = createPrimPool(grp, matMetal, "driveway_trench_grates");

    const aprons = [
      { x: -19.0, z: 31.0, yaw: 0.0, w: 4.4 },
      { x: 19.0, z: 31.0, yaw: 0.0, w: 4.4 },
      { x: -19.0, z: -33.0, yaw: Math.PI, w: 4.2 },
      { x: 19.0, z: -33.0, yaw: Math.PI, w: 4.2 },
    ];

    for (const a of aprons) {
      const cos = Math.cos(a.yaw);
      const sin = Math.sin(a.yaw);
      const xf = (lx, ly, lz) => [a.x + lx * cos + lz * sin, ly, a.z - lx * sin + lz * cos];

      // Cobble threshold paver band
      const pBase = xf(0, 0.08, 0.1);
      poolApron.get(40).addBox(pBase[0], pBase[1], pBase[2], a.w, 0.14, 2.0, colCobble, { yaw: a.yaw, groundY: 0.0 });
      // Side curb wing transitions
      for (const sx of [-(a.w * 0.5 + 0.35), a.w * 0.5 + 0.35]) {
        const wP = xf(sx, 0.095, 0.1);
        poolApron.get(24).addBox(wP[0], wP[1], wP[2], 0.70, 0.16, 2.1, colConcrete, { yaw: a.yaw, groundY: 0.0 });
      }
      // Sloped concrete ramp surface
      const rBL = xf(-a.w * 0.5, 0.165, -0.95);
      const rBR = xf(a.w * 0.5, 0.165, -0.95);
      const rFR = xf(a.w * 0.5, 0.025, 1.15);
      const rFL = xf(-a.w * 0.5, 0.025, 1.15);
      poolApron.get(16).addFlatQuad(rFL, rFR, rBR, rBL, shadeColor(colConcrete, 0.88), { groundY: 0.0 });

      // Cast-iron storm trench drain strip across apron mouth
      const gP = xf(0, 0.036, 1.05);
      const mbI = poolIron.get(160);
      mbI.addBox(gP[0], gP[1], gP[2], a.w - 0.1, 0.026, 0.28, colIron, { yaw: a.yaw, groundY: 0.0 });
      for (let k = -6; k <= 6; k++) {
        const barP = xf(k * (a.w - 0.4) / 12, 0.052, 1.05);
        mbI.addBox(barP[0], barP[1], barP[2], 0.04, 0.014, 0.26, colBronze, { yaw: a.yaw, groundY: 0.0 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (16 trees strictly inside 0.16m banquetas!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "alcorque_stone_pits");
    const poolGrate = createPrimPool(grp, matMetal, "alcorque_bronze_grates");
    const poolTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_canopies");

    // All tree coordinates are strictly inside raised banqueta (X in [-27.6,+27.6], Z in [-32.0,+29.8])
    // Clear of entrance_main (X=0, Z=+24.0..+32.0) and driveway aprons (X=±19.0)
    const treePits = [
      // South Av. de las Rosas promenade
      [-26.2, 28.4], [-13.2, 28.4], [-6.8, 28.4], [6.8, 28.4], [13.2, 28.4], [26.2, 28.4],
      // North cross-street banqueta
      [-25.8, -31.0], [-12.0, -31.0], [0.0, -31.0], [12.0, -31.0], [25.8, -31.0],
      // Central pedestrian plaza (Z=0)
      [-21.0, 0.0], [-7.5, 0.0], [7.5, 0.0], [21.0, 0.0],
      // East/West side banquetas
      [-26.6, 14.0],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz] = treePits[i];
      // Stone alcorque border ring anchored at Y = 0.16m
      poolPit.get(320).addRing(tx, 0.16, tz, 0.78, 1.06, 0.22, 14, colCantera, { groundY: 0.16 });
      // Dark cast-bronze tree grate
      poolGrate.get(280).addRing(tx, 0.17, tz, 0.30, 0.76, 0.02, 14, colBronze, { groundY: 0.16 });

      // Alternate Jacaranda (warm dusty-plum), Primavera (golden-amber), and Ficus (jade-green)
      const foliageCol = i % 3 === 0 ? colJacarandaWarm : i % 3 === 1 ? colPrimaveraGold : colFicusLeaf;
      const treeH = 7.4 + (i % 3) * 0.85;
      poolTree.get(4200).addTreeCluster(
        tx,
        0.16,
        tz,
        1,
        0.0,
        treeH,
        colBark,
        foliageCol,
        {
          seed: 1110 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (+Z street-front block facing Av. de las Rosas)
  //    NOTE: Central bay X in [-6.5, +6.5] leaves a TRUE OPEN portal for entrance_main!
  // =========================================================================
  const southBuildings = [
    { name: "S1", cx: -19.5, w: 10.0, d: 18.5, h: 8.4, col: colStuccoWarm, floors: 2 },
    { name: "S2", cx: -10.5, w: 8.0, d: 19.5, h: 12.2, col: colStuccoRose, floors: 3 },
    { name: "S3_Hero", cx: 0.0, w: 13.0, d: 19.5, h: 14.8, col: colIvory, floors: 4, hero: true },
    { name: "S4", cx: 10.5, w: 8.0, d: 19.5, h: 11.4, col: colStuccoOchre, floors: 3 },
    { name: "S5", cx: 19.5, w: 10.0, d: 18.5, h: 9.0, col: colStuccoCream, floors: 2 },
  ];
  const southFrontZ = 24.0;

  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matMasonry, "south_block_walls");
    const poolTrim = createPrimPool(grp, matMasonry, "south_block_trim");
    const poolIron = createPrimPool(grp, matMetal, "south_block_ironwork");
    const poolGlass = createPrimPool(grp, matWarmGlass, "south_block_glazing");
    const winPools = { poolTrim, poolGlass, poolIron };
    const winCols = { colTrim: colCantera, colGlass, colIron };

    for (let bi = 0; bi < southBuildings.length; bi++) {
      const b = southBuildings[bi];
      const cz = southFrontZ - b.d * 0.5;
      const mbW = poolWall.get(220);
      const mbT = poolTrim.get(360);

      if (b.hero) {
        // HERO BUILDING with hollow walkable entrance_main portal (X in [-1.80, +1.80], Y in [0.16, 4.10], Z in [17.6, 24.0])
        const openHalfW = 1.80;
        const openTopY = 4.10;
        const vestBackZ = 17.60; // 6.40m hollow depth from facade Z = +24.00
        const frontD = southFrontZ - vestBackZ;
        const rearD = b.d - frontD;
        const sideW = (b.w * 0.5) - openHalfW;

        // Rear solid block behind the vestibule (Z in [4.5, 17.6])
        mbW.addBox(b.cx, 0.16 + b.h * 0.5, vestBackZ - rearD * 0.5, b.w, b.h, rearD, b.col, { groundY: 0.16 });
        // Left & right ground-level bays flanking the hollow vestibule (Z in [17.6, 24.0], Y in [0.16, 4.10])
        mbW.addBox(-(openHalfW + sideW * 0.5), 0.16 + (openTopY - 0.16) * 0.5, vestBackZ + frontD * 0.5, sideW, openTopY - 0.16, frontD, b.col, { groundY: 0.16 });
        mbW.addBox(openHalfW + sideW * 0.5, 0.16 + (openTopY - 0.16) * 0.5, vestBackZ + frontD * 0.5, sideW, openTopY - 0.16, frontD, b.col, { groundY: 0.16 });
        // Upper mass spanning cleanly OVER the portal opening (Y in [4.10, 0.16 + b.h])
        const upperH = (0.16 + b.h) - openTopY;
        mbW.addBox(b.cx, openTopY + upperH * 0.5, vestBackZ + frontD * 0.5, b.w, upperH, frontD, b.col, { groundY: 0.16 });

        // Cornice band at top of hero building
        mbT.addCorniceProfile(b.cx, 0.16 + b.h - 0.55, cz, b.w + 0.1, 0.45, null, colCantera, {
          wrapRect: [b.w + 0.1, b.d + 0.1],
          height: 0.55,
          groundY: 0.16,
        });

        // Upper-floor windows & wrought-iron balconies on +Z facade (starting at floor 2, strictly above portal)
        for (let fl = 1; fl < b.floors; fl++) {
          const wy = 4.10 + (fl - 1) * 3.25 + 1.85;
          if (wy + 1.2 > 0.16 + b.h - 0.6) continue;
          for (const wx of [-4.2, -1.5, 1.5, 4.2]) {
            addRecessedWindow(winPools, wx, wy, southFrontZ, 1.65, 2.1, "+Z", winCols, { balcony: fl === 1 || fl === 2 });
          }
        }
        // Flanking ground-floor showcase windows (clear of central portal X in [-1.8, +1.8])
        for (const wx of [-4.3, 4.3]) {
          addRecessedWindow(winPools, wx, 2.15, southFrontZ, 2.2, 2.4, "+Z", winCols, { balcony: false });
        }
        // Rear windows facing central pedestrian passage (-Z)
        for (let fl = 1; fl < b.floors; fl++) {
          const wy = 0.16 + fl * 3.35 + 1.6;
          if (wy + 1.1 > 0.16 + b.h - 0.6) continue;
          for (const wx of [-4.0, 0.0, 4.0]) {
            addRecessedWindow(winPools, wx, wy, southFrontZ - b.d, 1.7, 2.0, "-Z", winCols, { balcony: fl === 1 });
          }
        }
      } else {
        // Standard stepped Chapalita building
        mbW.addBox(b.cx, 0.16 + b.h * 0.5, cz, b.w, b.h, b.d, b.col, { groundY: 0.16 });
        // Base plinth sockle
        mbT.addBox(b.cx, 0.16 + 0.55, cz, b.w + 0.16, 1.1, b.d + 0.16, shadeColor(colCantera, 0.90), { groundY: 0.16 });
        // Cornice molding
        mbT.addCorniceProfile(b.cx, 0.16 + b.h - 0.48, cz, b.w, 0.42, null, colCantera, {
          wrapRect: [b.w, b.d],
          height: 0.48,
          groundY: 0.16,
        });

        // Ground-floor arcade portico on S1 & S5
        if (bi === 0 || bi === 4) {
          mbT.addArcadeRow(b.cx, 0.16, southFrontZ + 0.25, 3, (b.w - 0.4) / 3, 3.8, 0.55, 0.46, colCantera, {
            segs: 10,
            groundY: 0.16,
          });
        }

        // Front (+Z) & Rear (-Z) recessed windows
        const nWin = Math.max(2, Math.floor(b.w / 3.2));
        for (let fl = 0; fl < b.floors; fl++) {
          const wy = 0.16 + fl * 3.35 + 2.05;
          if (wy + 1.1 > 0.16 + b.h - 0.6) continue;
          for (let wi = 0; wi < nWin; wi++) {
            const wx = b.cx - (nWin - 1) * 1.45 + wi * 2.9;
            if (fl > 0 || (bi !== 0 && bi !== 4)) {
              addRecessedWindow(winPools, wx, wy, southFrontZ, 1.55, 2.0, "+Z", winCols, { balcony: fl >= 1 });
            }
            addRecessedWindow(winPools, wx, wy, southFrontZ - b.d, 1.55, 1.9, "-Z", winCols, { balcony: fl === 1 });
          }
        }
        // End-cap windows on outer West (S1) and East (S5) facades
        if (bi === 0 || bi === 4) {
          const ex = bi === 0 ? b.cx - b.w * 0.5 : b.cx + b.w * 0.5;
          const facing = bi === 0 ? "-X" : "+X";
          for (let fl = 0; fl < b.floors; fl++) {
            const wy = 0.16 + fl * 3.35 + 2.05;
            if (wy + 1.1 > 0.16 + b.h - 0.6) continue;
            for (const wz of [cz - 5.2, cz, cz + 5.2]) {
              addRecessedWindow(winPools, ex, wy, wz, 1.6, 1.95, facing, winCols, { balcony: fl === 1 });
            }
          }
        }
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN walkable street-aligned vestibule at X=0, Z=+24.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matMasonry, "entrance_main_cantera");
    const poolBronze = createPrimPool(grp, matMetal, "entrance_main_bronze");
    const poolWood = createPrimPool(grp, matTerracotta, "entrance_main_parota");
    const poolOled = createPrimPool(grp, matWarmOled, "entrance_main_amber_coves");

    const mbS = poolStone.get(400);
    const mbB = poolBronze.get(300);
    const mbP = poolWood.get(300);
    const mbO = poolOled.get(200);

    // Vestibule clear opening: X in [-1.80, +1.80] (3.60m), Y in [0.16, 4.10] (3.94m), Z in [17.6, 24.0] (6.40m)
    // Sculpted cantera jamb pilasters framing the portal exterior (strictly outside X=±1.80)
    mbS.addBox(-2.08, 2.13, 24.16, 0.56, 3.94, 0.42, colCantera, { groundY: 0.16 });
    mbS.addBox(2.08, 2.13, 24.16, 0.56, 3.94, 0.42, colCantera, { groundY: 0.16 });
    mbS.addBox(-2.08, 0.42, 24.22, 0.68, 0.52, 0.54, shadeColor(colCantera, 0.88), { groundY: 0.16 });
    mbS.addBox(2.08, 0.42, 24.22, 0.68, 0.52, 0.54, shadeColor(colCantera, 0.88), { groundY: 0.16 });
    // Sculpted lintel header above Y = 4.10
    mbS.addBox(0, 4.38, 24.20, 4.96, 0.56, 0.50, shadeColor(colCantera, 1.04), { groundY: 0.16 });

    // Projecting parota & bronze marquee canopy above Y = 4.45m
    mbB.addBox(0, 4.62, 25.10, 5.20, 0.18, 2.10, colIron, { groundY: 0.16 });
    mbP.addBox(0, 4.50, 25.10, 4.96, 0.10, 1.92, colTerra, { groundY: 0.16 });
    // Warm amber soffit linear light under marquee
    mbO.addBox(0, 4.44, 25.15, 3.40, 0.04, 0.24, colAmber, { groundY: 0.16 });

    // Diagonal bronze tension tie rods from facade to canopy edge
    for (const sx of [-2.25, 2.25]) {
      mbB.addTube([[sx, 5.75, 24.05], [sx, 4.70, 25.95]], 0.036, 8, colBronze, { groundY: 0.16 });
    }

    // Hollow walkable vestibule interior floor, walls, ceiling (Z in [17.6, 24.0])
    mbS.addBox(0, 0.175, 20.80, 3.60, 0.03, 6.40, colIvory, { groundY: 0.16 });
    // Parota wood-slat wainscoting along interior side walls
    mbP.addBox(-1.76, 1.30, 20.80, 0.08, 2.25, 6.20, colTerra, { groundY: 0.16 });
    mbP.addBox(1.76, 1.30, 20.80, 0.08, 2.25, 6.20, colTerra, { groundY: 0.16 });
    // Coffered ceiling & warm-amber OLED cove strips
    mbS.addBox(0, 4.02, 20.80, 3.60, 0.16, 6.40, shadeColor(colIvory, 0.94), { groundY: 0.16 });
    for (const cz of [19.0, 20.8, 22.6]) {
      mbO.addBox(0, 3.92, cz, 2.80, 0.04, 0.26, colAmber, { groundY: 0.16 });
    }
    // Interior back-wall reception feature & bronze divider screen at Z = 17.75 (full 6.2m depth clear!)
    mbP.addBox(0, 1.05, 18.25, 2.20, 0.95, 0.55, shadeColor(colTerra, 0.92), { groundY: 0.16 });
    mbS.addBox(0, 1.56, 18.25, 2.30, 0.08, 0.62, colIvory, { groundY: 0.16 });
    mbO.addBox(0, 2.85, 17.72, 2.00, 0.08, 0.08, colAmber, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (5 stepped Chapalita buildings Z in [-28.0, -4.5])
  // =========================================================================
  const northBuildings = [
    { name: "N1", cx: -19.5, w: 10.0, d: 21.5, h: 9.2, col: colStuccoCream, floors: 2 },
    { name: "N2", cx: -10.0, w: 9.0, d: 23.0, h: 13.4, col: colBrick, floors: 3 },
    { name: "N3", cx: 0.0, w: 11.0, d: 23.5, h: 15.6, col: colIvory, floors: 4 },
    { name: "N4", cx: 10.0, w: 9.0, d: 22.5, h: 12.0, col: colStuccoOchre, floors: 3 },
    { name: "N5", cx: 19.5, w: 10.0, d: 21.5, h: 8.6, col: colStuccoWarm, floors: 2 },
  ];
  const northSouthZ = -4.5;

  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matMasonry, "north_block_walls");
    const poolTrim = createPrimPool(grp, matMasonry, "north_block_trim");
    const poolIron = createPrimPool(grp, matMetal, "north_block_ironwork");
    const poolGlass = createPrimPool(grp, matWarmGlass, "north_block_glazing");
    const winPools = { poolTrim, poolGlass, poolIron };
    const winCols = { colTrim: colCantera, colGlass, colIron };

    for (let bi = 0; bi < northBuildings.length; bi++) {
      const b = northBuildings[bi];
      const cz = northSouthZ - b.d * 0.5;
      const mbW = poolWall.get(220);
      const mbT = poolTrim.get(360);

      mbW.addBox(b.cx, 0.16 + b.h * 0.5, cz, b.w, b.h, b.d, b.col, { groundY: 0.16 });
      mbT.addBox(b.cx, 0.16 + 0.55, cz, b.w + 0.16, 1.1, b.d + 0.16, shadeColor(colCantera, 0.90), { groundY: 0.16 });
      mbT.addCorniceProfile(b.cx, 0.16 + b.h - 0.50, cz, b.w, 0.44, null, colCantera, {
        wrapRect: [b.w, b.d],
        height: 0.50,
        groundY: 0.16,
      });

      // Ground-floor arcade along central plaza on N3
      if (bi === 2) {
        mbT.addArcadeRow(b.cx, 0.16, northSouthZ + 0.28, 3, (b.w - 0.6) / 3, 3.8, 0.55, 0.48, colCantera, {
          segs: 10,
          groundY: 0.16,
        });
      }

      const nWin = Math.max(2, Math.floor(b.w / 3.2));
      for (let fl = 0; fl < b.floors; fl++) {
        const wy = 0.16 + fl * 3.35 + 2.05;
        if (wy + 1.1 > 0.16 + b.h - 0.6) continue;
        for (let wi = 0; wi < nWin; wi++) {
          const wx = b.cx - (nWin - 1) * 1.45 + wi * 2.9;
          // South (+Z) facade facing central plaza
          if (fl > 0 || bi !== 2) {
            addRecessedWindow(winPools, wx, wy, northSouthZ, 1.55, 2.0, "+Z", winCols, { balcony: fl >= 1 });
          }
          // North (-Z) facade facing north cross-street
          addRecessedWindow(winPools, wx, wy, northSouthZ - b.d, 1.55, 1.95, "-Z", winCols, { balcony: fl === 1 || fl === 2 });
        }
      }

      // End-cap windows on outer West (N1) and East (N5) facades
      if (bi === 0 || bi === 4) {
        const ex = bi === 0 ? b.cx - b.w * 0.5 : b.cx + b.w * 0.5;
        const facing = bi === 0 ? "-X" : "+X";
        for (let fl = 0; fl < b.floors; fl++) {
          const wy = 0.16 + fl * 3.35 + 2.05;
          if (wy + 1.1 > 0.16 + b.h - 0.6) continue;
          for (const wz of [cz - 5.5, cz, cz + 5.5]) {
            addRecessedWindow(winPools, ex, wy, wz, 1.6, 1.95, facing, winCols, { balcony: fl === 1 });
          }
        }
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Rooftops, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolStucco = createPrimPool(grp, matMasonry, "azotea_elastomeric_decks");
    const poolTerra = createPrimPool(grp, matTerracotta, "azotea_terracotta_parapets");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_hvac_solar_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "azotea_skylight_glazing");
    const azPools = { poolStucco, poolTerra, poolMetal, poolGlass };
    const azCols = { colIvory, colTerra, colSand, colSteel, colBronze, colGlass, colDark: colIron };

    southBuildings.forEach((b, i) => {
      addAzoteaDetail(azPools, b.cx, southFrontZ - b.d * 0.5, b.w, b.d, 0.16 + b.h, i, azCols);
    });
    northBuildings.forEach((b, i) => {
      addAzoteaDetail(azPools, b.cx, northSouthZ - b.d * 0.5, b.w, b.d, 0.16 + b.h, i + 5, azCols);
    });

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Streetlamps, bollards, benches, street signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "chapalita_lamps_bollards");
    const poolWood = createPrimPool(grp, matTerracotta, "chapalita_benches_slats");
    const poolOled = createPrimPool(grp, matWarmOled, "chapalita_amber_globes");

    // 12 ornate Guadalajara streetlamp standards along Av. de las Rosas, north street & central plaza
    const lampCoords = [
      [-23.0, 30.8], [-11.5, 30.8], [-4.5, 30.8], [4.5, 30.8], [11.5, 30.8], [23.0, 30.8],
      [-22.0, -32.6], [-8.0, -32.6], [8.0, -32.6], [22.0, -32.6],
      [-14.5, 0.0], [14.5, 0.0],
    ];
    for (const [lx, lz] of lampCoords) {
      const mbM = poolMetal.get(320);
      mbM.addLathe(
        lx,
        0.16,
        lz,
        [[0.22, 0], [0.20, 0.36], [0.12, 0.52], [0.09, 1.4], [0.065, 4.6], [0.11, 4.8], [0.06, 5.0]],
        10,
        colIron,
        { groundY: 0.16 }
      );
      // Warm amber OLED lantern globe
      poolOled.get(220).addSphere(lx, 5.26, lz, 0.24, 0.28, 0.24, 8, 10, colAmber, { groundY: 0.16 });
      // Lantern cap finial
      mbM.addLathe(lx, 5.50, lz, [[0.28, 0], [0.12, 0.14], [0.03, 0.26], [0.0, 0.30]], 8, colBronze, { groundY: 0.16 });
    }

    // Sidewalk bollards guarding crosswalk corners (strictly clear of entrance_main X in [-1.8, +1.8]!)
    const bollardCoords = [
      [-25.4, 31.2], [-24.0, 31.2], [24.0, 31.2], [25.4, 31.2],
      [-25.4, -33.2], [-24.0, -33.2], [24.0, -33.2], [25.4, -33.2],
      [-3.4, 29.8], [3.4, 29.8],
    ];
    for (const [bx, bz] of bollardCoords) {
      poolMetal.get(160).addLathe(
        bx,
        0.16,
        bz,
        [[0.11, 0], [0.10, 0.72], [0.115, 0.80], [0.08, 0.88], [0.0, 0.90]],
        10,
        colIron,
        { groundY: 0.16 }
      );
      poolOled.get(60).addRing(bx, 0.84, bz, 0.095, 0.112, 0.05, 10, colAmber, { groundY: 0.16 });
    }

    // 6 Parota-and-iron sidewalk benches in the central plaza & Av. de las Rosas promenade
    const benches = [
      { x: -10.0, z: 26.8, yaw: 0.0 },
      { x: 10.0, z: 26.8, yaw: 0.0 },
      { x: -17.5, z: -2.6, yaw: 0.0 },
      { x: -3.5, z: 2.6, yaw: Math.PI },
      { x: 3.5, z: -2.6, yaw: 0.0 },
      { x: 17.5, z: 2.6, yaw: Math.PI },
    ];
    for (const bn of benches) {
      const cos = Math.cos(bn.yaw);
      const sin = Math.sin(bn.yaw);
      const xf = (lx, ly, lz) => [bn.x + lx * cos + lz * sin, ly, bn.z - lx * sin + lz * cos];
      const mbM = poolMetal.get(160);
      const mbW = poolWood.get(140);
      for (const sx of [-0.72, 0.0, 0.72]) {
        const legP = xf(sx, 0.36, 0);
        mbM.addBox(legP[0], legP[1], legP[2], 0.07, 0.40, 0.50, colIron, { yaw: bn.yaw, groundY: 0.16 });
        const bkP = xf(sx, 0.68, -0.22);
        mbM.addBox(bkP[0], bkP[1], bkP[2], 0.06, 0.44, 0.06, colIron, { yaw: bn.yaw, groundY: 0.16 });
      }
      for (let s = 0; s < 3; s++) {
        const stP = xf(0, 0.57, -0.14 + s * 0.16);
        mbW.addBox(stP[0], stP[1], stP[2], 1.85, 0.045, 0.12, colTerra, { yaw: bn.yaw, groundY: 0.16 });
      }
      for (let s = 0; s < 2; s++) {
        const bkS = xf(0, 0.74 + s * 0.16, -0.18);
        mbW.addBox(bkS[0], bkS[1], bkS[2], 1.85, 0.11, 0.045, colTerra, { yaw: bn.yaw, groundY: 0.16 });
      }
    }

    // Corner street signage totem poles ("Av. de las Rosas" blade signs)
    for (const sx of [-28.0, 28.0]) {
      poolMetal.get(120).addCylinder(sx, 0.16, 30.2, 0.055, 0.050, 3.15, 10, colIron, { groundY: 0.16 });
      poolMetal.get(60).addBox(sx + (sx < 0 ? 0.55 : -0.55), 3.05, 30.2, 1.15, 0.28, 0.06, colJade, { groundY: 0.16 });
      poolOled.get(40).addBox(sx + (sx < 0 ? 0.55 : -0.55), 3.05, 30.24, 0.96, 0.08, 0.02, colAmber, { groundY: 0.16 });
      poolMetal.get(60).addBox(sx, 2.72, 30.2 + 0.55, 0.06, 0.26, 1.10, colTerra, { groundY: 0.16 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Build Root node ONCE with all non-root required parts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const finalPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = finalPartNames.map((partName) => {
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

  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: southFrontZ,
      widthM: 3.6,
      heightM: 3.94,
      hollowDepthM: 6.4,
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
    yawDeg: entry.yawDeg ?? STREET_AZIMUTH_DEG,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? STREET_AZIMUTH_DEG,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...finalPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC111();
