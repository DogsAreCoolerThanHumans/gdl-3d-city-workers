#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C156
 * Zapopan Centro Av Hidalgo y Arco de Ingreso
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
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
const SHARD_ID = "C156";
const BUILDER_NAME = "build_C156.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Hidalgo";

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

function buildC156() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C156_Zapopan_Centro_Av_Hidalgo_Arco");

  // Warm Zero-Blue Zapopan Cantera & Colonial PBR Materials
  const matRoad = scene.addMaterial("Calzada_Asfalto_Empedrado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Zapopan_Porphyry", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matStucco = scene.addMaterial("Fachadas_Stucco_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Teja_Barro_Parota_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Zapopan", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmGlow = scene.addMaterial("Luminarias_Ambar_Zapopan", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.60, 0.16],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (#DFC5A2 #C9A173 #8E4B32 #3A3632 #2D6A4F #FFB74D)
  // Strictly Zero-Blue (even jacaranda blossoms are warm mauve-violet with B <= R!)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraWarm = hexToLinear("#C9A173");
  const colCanteraDeep = hexToLinear("#A88058");
  const colIvory = hexToLinear("#EFE6D6");
  const colTerracotta = hexToLinear("#8E4B32");
  const colClayBright = hexToLinear("#B45B38");
  const colOchreWall = hexToLinear("#D5A66B");
  const colSalmonWall = hexToLinear("#C98364");
  const colAsphalt = hexToLinear("#3A3632");
  const colCobbleDark = hexToLinear("#4E433B");
  const colCobbleWarm = hexToLinear("#6B5B4D");
  const colRecinto = hexToLinear("#4B443E");
  const colParota = hexToLinear("#6C4227");
  const colIronDark = hexToLinear("#2A2623");
  const colBronze = hexToLinear("#9E6E3F");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#41744C");
  const colFoliageBright = hexToLinear("#568B56");
  const colPrimavera = hexToLinear("#F2AE3A");
  // Zero-blue jacaranda mauve-violet (R > B, authentic Zapopan spring blooms)
  const colJacaranda = hexToLinear("#9E6F95");
  const colJacarandaLit = hexToLinear("#B887AC");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colTactile = hexToLinear("#E69C24");

  // Parcel Coordinate Map (exact match to dimensionsM 68 x 18 x 92):
  //   X in [-34.0, +34.0] (68.0 m), Z in [-46.0, +46.0] (92.0 m), minY = 0.0000 m
  //   Av. Hidalgo main front road: Z in [+36.0, +46.0]
  //   Rear lane (Emilio Carranza): Z in [-46.0, -39.0]
  //   Side lanes: X in [-34.0, -29.0] and X in [+29.0, +34.0]
  //   Main raised 0.16m banqueta island: X in [-29.0, +29.0], Z in [-39.0, +36.0]
  //   South_Facade_Block_Stepped (+Z street-front block): X in [-25.0, +25.0], Z in [+12.0, +28.0]
  //     -> Split cleanly around X in [-3.0, +3.0] so entrance_main (Arco de Ingreso) is 100% hollow!
  //   Central Civic Plaza / Paseo Hidalgo: X in [-19.5, +19.5], Z in [-14.0, +12.0]
  //     -> Framed by side colonial portales X in [-25.0, -19.5] and [+19.5, +25.0]
  //   North_Facade_Block_Stepped: X in [-25.0, +25.0], Z in [-34.5, -14.0]
  //   entrance_main (+Z): localX = 0.0, localZ = +28.0, widthM = 5.4, heightM = 6.2, hollowDepthM = 16.0

  const nodeMap = new Map();
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;

  // =========================================================================
  // Helper: stepped architectural window / balcony module
  // =========================================================================
  const addBalconyUnit = (poolStone, poolWood, poolIron, poolGlass, poolGlow, bx, by, bz, nx, nz, w = 2.0, hasPlanter = false) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = poolStone.get(240);
    const mbGl = poolGlass.get(160);
    const mbIr = poolIron.get(800);
    const mbWd = poolWood.get(320);

    // Recessed window glazing + frame + lintel + parota shutters
    mbGl.addBox(bx + nx * 0.05, by + 1.18, bz + nz * 0.05, w - 0.36, 2.08, 0.08, colAmber, { yaw, groundY: by });
    mbIr.addBox(bx + nx * 0.09, by + 1.18, bz + nz * 0.09, 0.06, 2.08, 0.10, colIronDark, { yaw, groundY: by });
    mbIr.addBox(bx + nx * 0.09, by + 1.56, bz + nz * 0.09, w - 0.36, 0.05, 0.10, colIronDark, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.12, by + 2.34, bz + nz * 0.12, w + 0.12, 0.22, 0.26, colCanteraLight, { yaw, groundY: by + 2.0 });
    mbSt.addBox(bx + nx * 0.11, by + 2.50, bz + nz * 0.11, w + 0.26, 0.10, 0.32, colCanteraWarm, { yaw, groundY: by + 2.2 });

    // Flanking wooden shutters
    for (const s of [-1, 1]) {
      const sx = bx + nx * 0.12 + nz * s * (w * 0.44);
      const sz = bz + nz * 0.12 - nx * s * (w * 0.44);
      mbWd.addBox(sx, by + 1.18, sz, 0.26, 2.04, 0.06, colParota, { yaw, groundY: by });
    }

    // Balcony slab + wrought-iron railing
    const dOut = 0.84;
    const px = bx + nx * (dOut * 0.5);
    const pz = bz + nz * (dOut * 0.5);
    mbSt.addBox(px, by + 0.06, pz, w + 0.44, 0.14, dOut, colCanteraLight, { yaw, groundY: by });
    for (const cs of [-1, 1]) {
      const cx = bx + nx * 0.34 + nz * cs * (w * 0.42);
      const cz = bz + nz * 0.34 - nx * cs * (w * 0.42);
      mbSt.addBox(cx, by - 0.18, cz, 0.16, 0.34, 0.56, colCanteraWarm, { yaw, groundY: by - 0.4 });
    }

    const rxL = bx + nx * (dOut - 0.06) - nz * (w * 0.5 + 0.14);
    const rzL = bz + nz * (dOut - 0.06) + nx * (w * 0.5 + 0.14);
    const rxR = bx + nx * (dOut - 0.06) + nz * (w * 0.5 + 0.14);
    const rzR = bz + nz * (dOut - 0.06) - nx * (w * 0.5 + 0.14);
    const bxL = bx + nx * 0.06 - nz * (w * 0.5 + 0.14);
    const bzL = bz + nz * 0.06 + nx * (w * 0.5 + 0.14);
    const bxR = bx + nx * 0.06 + nz * (w * 0.5 + 0.14);
    const bzR = bz + nz * 0.06 - nx * (w * 0.5 + 0.14);

    mbIr.addTube([[bxL, by + 0.98, bzL], [rxL, by + 0.98, rzL], [rxR, by + 0.98, rzR], [bxR, by + 0.98, bzR]], 0.025, 4, colIronDark, { groundY: by });
    mbIr.addTube([[bxL, by + 0.24, bzL], [rxL, by + 0.24, rzL], [rxR, by + 0.24, rzR], [bxR, by + 0.24, bzR]], 0.020, 4, colIronDark, { groundY: by });
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      const sx = rxL + (rxR - rxL) * t;
      const sz = rzL + (rzR - rzL) * t;
      mbIr.addCylinder(sx, by + 0.12, sz, 0.015, 0.015, 0.86, 4, colBronze, { groundY: by, capTop: false, capBottom: false });
    }

    if (hasPlanter && poolGlow) {
      poolGlow.get(60).addBox(bx + nx * 0.62, by - 0.02, bz + nz * 0.62, w * 0.8, 0.03, 0.06, colAmber, { yaw, groundY: by - 0.1, aoStrength: 0.04 });
    }
  };

  const addGroundWindow = (poolStone, poolIron, poolGlass, poolWood, wx, wy, wz, nx, nz, w = 2.4, h = 2.6, isAwning = true) => {
    const yaw = Math.atan2(nx, nz);
    poolGlass.get(120).addBox(wx + nx * 0.05, wy + h * 0.5, wz + nz * 0.05, w - 0.2, h - 0.12, 0.08, colAmber, { yaw, groundY: wy });
    poolStone.get(220).addBox(wx + nx * 0.10, wy + h + 0.12, wz + nz * 0.10, w + 0.24, 0.24, 0.26, colCanteraLight, { yaw, groundY: wy + h });
    poolStone.get(160).addBox(wx + nx * 0.10, wy + 0.10, wz + nz * 0.10, w + 0.16, 0.20, 0.24, colCanteraWarm, { yaw, groundY: wy });
    for (const s of [-1, 1]) {
      const sx = wx + nx * 0.10 + nz * s * (w * 0.5);
      const sz = wz + nz * 0.10 - nx * s * (w * 0.5);
      poolStone.get(120).addBox(sx, wy + h * 0.5, sz, 0.20, h + 0.1, 0.24, colCanteraLight, { yaw, groundY: wy });
    }
    if (isAwning) {
      poolWood.get(180).addBox(wx + nx * 0.52, wy + h + 0.36, wz + nz * 0.52, w + 0.30, 0.10, 0.96, colTerracotta, { yaw, groundY: wy + h });
      poolIron.get(140).addBox(wx + nx * 0.92, wy + h + 0.34, wz + nz * 0.92, w + 0.34, 0.14, 0.08, colIronDark, { yaw, groundY: wy + h });
    }
  };

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Road Base Y=0.0 + 0.160m Raised Banquetas + Central Plaza Paving)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "c156_road_base");
    const poolWalk = createPrimPool(grp, matCantera, "c156_banqueta_016m");
    const poolMark = createPrimPool(grp, matStucco, "c156_crosswalks");
    const poolIron = createPrimPool(grp, matIron, "c156_manholes");

    // Solid full parcel base plate strictly resting at Y = 0.0000..0.0140 m
    poolRoad.get(64).addBox(0, 0.007, 0, 68.0, 0.014, 92.0, colAsphalt, { groundY: 0.0 });

    // Av. Hidalgo (+Z) road lanes with river-cobble shoulders & crowned asphalt center (Z: +36..+46)
    addParametricPatch(
      poolRoad,
      68,
      14,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 46.0 - v * 10.0;
        const isShoulder = v > 0.78 || v < 0.14;
        const crown = isShoulder
          ? 0.014 * Math.abs(Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 7))
          : 0.022 * Math.sin(v * Math.PI);
        return [x, 0.014 + crown, z];
      },
      (u, v) => {
        if (v > 0.78 || v < 0.14) {
          return (Math.floor(u * 34) + Math.floor(v * 7)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
        }
        return colAsphalt;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 5 }
    );

    // Rear street (-Z: -46..-39) & side cobble lanes (X: -34..-29 and +29..+34)
    addParametricPatch(
      poolRoad,
      54,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -39.0 - v * 7.0;
        return [x, 0.014 + 0.016 * Math.sin(v * Math.PI), z];
      },
      (u, v) => ((Math.floor(u * 27) + Math.floor(v * 4)) % 2 === 0 ? colAsphalt : colCobbleDark),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 3.5 }
    );

    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        8,
        42,
        (u, v) => [
          (sx < 0 ? -34.0 : 29.0) + u * 5.0,
          0.014 + 0.012 * Math.abs(Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI * 21)),
          36.0 - v * 75.0,
        ],
        (u, v) => ((Math.floor(u * 4) + Math.floor(v * 21)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 2.5, uvScaleV: 37.5 }
      );
    }

    // Zebra crosswalk stripes on Av. Hidalgo (+Z) & side lanes + dashed amber centerline
    const mbMk = poolMark.get(4000);
    for (const cx of [-25.0, 0.0, 25.0]) {
      for (let k = 0; k < 7; k++) {
        mbMk.addBox(cx - 2.4 + k * 0.80, 0.036, 40.2, 0.44, 0.014, 5.2, colIvory, { groundY: 0.0 });
      }
    }
    for (let d = -6; d <= 6; d++) {
      if (Math.abs(d) < 1) continue;
      mbMk.addBox(d * 4.8, 0.036, 41.0, 2.4, 0.010, 0.16, colAmber, { groundY: 0.0 });
    }
    for (const mx of [-15.0, 15.0]) {
      poolIron.get(512).addCylinder(mx, 0.020, 42.4, 0.46, 0.44, 0.022, 16, colIronDark, { groundY: 0.0 });
      poolIron.get(512).addCylinder(mx, 0.020, -42.5, 0.44, 0.42, 0.022, 16, colIronDark, { groundY: 0.0 });
    }

    // Continuous 0.160m Raised Banqueta & Civic Promenade Deck (X: -29..+29, Z: -39..+36)
    const mbWk = poolWalk.get(6000);
    addParametricPatch(
      poolWalk,
      46,
      56,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const z = 36.0 - v * 75.0;
        const distJoint = (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.06) ? 0.004 : 0;
        return [x, 0.160 - distJoint, z];
      },
      (u, v, p) => {
        const x = p[0];
        const z = p[2];
        // Decorative Zapopan cantera runner down Paseo Hidalgo center
        if (Math.abs(x) < 3.6 && z >= -14.5 && z <= 35.5) {
          return (Math.floor((x + 3.6) * 0.8) + Math.floor((z + 15) * 0.8)) % 2 === 0 ? colCanteraLight : colIvory;
        }
        if (Math.abs(x) > 27.6 || z > 34.4 || z < -37.6) {
          return colRecinto;
        }
        return (Math.floor((x + 30) * 0.5) + Math.floor((z + 40) * 0.5)) % 2 === 0 ? colCanteraLight : colCanteraWarm;
      },
      { groundY: 0.0, uvScaleU: 29, uvScaleV: 37.5 }
    );

    // Beveled outer curb walls around the entire 58m x 75m banqueta perimeter
    mbWk.addBox(0, 0.080, 36.02, 57.6, 0.158, 0.24, colRecinto, { groundY: 0.0 });
    mbWk.addBox(0, 0.080, -39.02, 57.6, 0.158, 0.24, colRecinto, { groundY: 0.0 });
    mbWk.addBox(-29.02, 0.080, -1.5, 0.24, 0.158, 74.6, colRecinto, { groundY: 0.0 });
    mbWk.addBox(29.02, 0.080, -1.5, 0.24, 0.158, 74.6, colRecinto, { groundY: 0.0 });
    // Beveled top chamfers
    mbWk.addBox(0, 0.155, 35.94, 57.4, 0.025, 0.16, colCanteraLight, { groundY: 0.1 });
    mbWk.addBox(0, 0.155, -38.94, 57.4, 0.025, 0.16, colCanteraLight, { groundY: 0.1 });
    mbWk.addBox(-28.94, 0.155, -1.5, 0.16, 0.025, 74.4, colCanteraLight, { groundY: 0.1 });
    mbWk.addBox(28.94, 0.155, -1.5, 0.16, 0.025, 74.4, colCanteraLight, { groundY: 0.1 });

    // Central octagonal plaza medallion inlaid flush on Paseo Hidalgo (X=0, Z=-1.0)
    mbWk.addRing(0, 0.155, -1.0, 3.8, 4.9, 0.024, 8, colRecinto, { groundY: 0.15, phase: Math.PI / 8 });
    mbWk.addRing(0, 0.158, -1.0, 2.2, 3.7, 0.022, 8, colTerracotta, { groundY: 0.15, phase: Math.PI / 8 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA Curb Ramps with Yellow Tactile Dome Pads)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matCantera, "c156_ada_ramps");
    const poolTact = createPrimPool(grp, matWarmGlow, "c156_tactile_domes");

    const addAdaRamp = (cx, cz, nx, nz, width = 2.6, depth = 1.9) => {
      const yaw = Math.atan2(nx, nz);
      const mbC = poolConc.get(400);
      const mbT = poolTact.get(1600);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy];

      // Sloped concrete ramp surface flush from banqueta (0.164m) down to road (0.026m)
      const hw = width * 0.5;
      mbC.addFlatQuad(
        xf(-hw, 0.026, depth * 0.5),
        xf(hw, 0.026, depth * 0.5),
        xf(hw, 0.165, -depth * 0.5),
        xf(-hw, 0.165, -depth * 0.5),
        colIvory,
        { groundY: 0.0 }
      );
      // Flared triangular cheek curbs
      for (const s of [-1, 1]) {
        const fw = s * (hw + 0.45);
        mbC.addFlatQuad(
          xf(s * hw, 0.026, depth * 0.5),
          xf(fw, 0.162, depth * 0.5),
          xf(s * hw, 0.165, -depth * 0.5),
          xf(s * hw, 0.165, -depth * 0.5),
          colCanteraWarm,
          { groundY: 0.0 }
        );
      }
      // Tactile amber-yellow warning pad & truncated domes
      const padZ = depth * 0.16;
      mbT.addBox(cx + nx * padZ, 0.088, cz + nz * padZ, width - 0.30, 0.032, 0.72, colTactile, { yaw, groundY: 0.05, aoStrength: 0.04 });
      for (let ix = -4; ix <= 4; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const p = xf(ix * 0.24, 0.098 + (0.08 - iz * 0.016), padZ + iz * 0.21);
          mbT.addCylinder(p[0], p[1] - 0.06, p[2], 0.034, 0.022, 0.028, 7, colAmber, { groundY: 0.08, capBottom: false });
        }
      }
    };

    // 4 Av. Hidalgo (+Z) ramps (corners + flanking Arco de Ingreso crosswalk)
    addAdaRamp(-25.0, 35.15, 0, 1, 2.8, 1.9);
    addAdaRamp(0.0, 35.15, 0, 1, 3.6, 1.9);
    addAdaRamp(25.0, 35.15, 0, 1, 2.8, 1.9);
    // 2 rear corners (-Z)
    addAdaRamp(-25.0, -38.15, 0, -1, 2.6, 1.8);
    addAdaRamp(25.0, -38.15, 0, -1, 2.6, 1.8);
    // 4 side-street ramps (-X, +X)
    addAdaRamp(-28.15, 31.5, -1, 0, 2.4, 1.8);
    addAdaRamp(28.15, 31.5, 1, 0, 2.4, 1.8);
    addAdaRamp(-28.15, -34.5, -1, 0, 2.4, 1.8);
    addAdaRamp(28.15, -34.5, 1, 0, 2.4, 1.8);

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 Sloped Side/Rear Service Driveways with Trench Drain Grates)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matCantera, "c156_driveway_aprons");
    const poolGrate = createPrimPool(grp, matIron, "c156_trench_drains");

    const addApron = (cx, cz, nx, nz, w = 4.6, d = 2.4) => {
      const yaw = Math.atan2(nx, nz);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, cz - lx * sy + lz * cy];
      const mbA = poolApron.get(300);
      const mbG = poolGrate.get(600);
      const hw = w * 0.5;
      mbA.addFlatQuad(
        xf(-hw, 0.025, d * 0.5),
        xf(hw, 0.025, d * 0.5),
        xf(hw, 0.165, -d * 0.5),
        xf(-hw, 0.165, -d * 0.5),
        colRecinto,
        { groundY: 0.0 }
      );
      for (const s of [-1, 1]) {
        mbA.addBox(...xf(s * (hw + 0.18), 0.10, 0), 0.32, 0.14, d, colCanteraWarm, { yaw, groundY: 0.0 });
      }
      // Trench drain bars across throat
      for (let i = -5; i <= 5; i++) {
        const gp = xf(i * (w / 12), 0.044, d * 0.42);
        mbG.addBox(gp[0], gp[1], gp[2], 0.22, 0.022, 0.28, colIronDark, { yaw, groundY: 0.0 });
      }
      mbG.addBox(...xf(0, 0.036, d * 0.42), w, 0.016, 0.34, colAsphalt, { yaw, groundY: 0.0 });
    };

    // East & West side access aprons + 2 rear Calle Emilio Carranza service aprons
    addApron(-27.8, -1.5, -1, 0, 4.8, 2.4);
    addApron(27.8, -1.5, 1, 0, 4.8, 2.4);
    addApron(-12.5, -37.8, 0, -1, 4.8, 2.4);
    addApron(12.5, -37.8, 0, -1, 4.8, 2.4);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (16 Stone Tree Pits Strictly on Banquetas/Plaza)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matCantera, "c156_tree_pits");
    const poolGrate = createPrimPool(grp, matIron, "c156_tree_grates");
    const poolTree = createPrimPool(grp, matBotanical, "c156_jacaranda_primavera_trees");

    // Strictly inside X in [-27.8, +27.8], Z in [-37.2, +34.4] — ZERO trees on asphalt or blocking entrance_main!
    const treeSpecs = [
      // +Z Av. Hidalgo front banqueta (6 trees flanking central walkway X = -4..+4 clear!)
      { x: -21.5, z: 32.8, kind: "jacaranda", h: 9.2 },
      { x: -13.5, z: 32.8, kind: "primavera", h: 8.6 },
      { x: -6.8, z: 32.8, kind: "jacaranda", h: 9.0 },
      { x: 6.8, z: 32.8, kind: "primavera", h: 8.8 },
      { x: 13.5, z: 32.8, kind: "jacaranda", h: 9.3 },
      { x: 21.5, z: 32.8, kind: "primavera", h: 8.7 },
      // Central Paseo Hidalgo courtyard planters (4 signature trees framing central medallion)
      { x: -11.5, z: 5.5, kind: "jacaranda", h: 10.2 },
      { x: 11.5, z: 5.5, kind: "primavera", h: 9.8 },
      { x: -11.5, z: -7.5, kind: "primavera", h: 9.6 },
      { x: 11.5, z: -7.5, kind: "jacaranda", h: 10.0 },
      // Side banqueta avenue trees (4 laurels)
      { x: -27.2, z: 18.0, kind: "laurel", h: 8.2 },
      { x: 27.2, z: 18.0, kind: "laurel", h: 8.2 },
      { x: -27.2, z: -22.0, kind: "laurel", h: 8.4 },
      { x: 27.2, z: -22.0, kind: "laurel", h: 8.4 },
      // Rear Emilio Carranza banqueta (2 trees)
      { x: -18.5, z: -36.8, kind: "jacaranda", h: 8.8 },
      { x: 18.5, z: -36.8, kind: "primavera", h: 8.5 },
    ];

    for (let i = 0; i < treeSpecs.length; i++) {
      const t = treeSpecs[i];
      // Carved octagonal/cylindrical cantera pit curb + slotted cast-iron grate + soil disk
      poolPit.get(512).addRing(t.x, 0.16, t.z, 0.90, 1.24, 0.24, 10, colCanteraWarm, { groundY: 0.16 });
      poolGrate.get(512).addRing(t.x, 0.172, t.z, 0.34, 0.89, 0.024, 12, colIronDark, { groundY: 0.16 });
      const foliageCol =
        t.kind === "jacaranda"
          ? (i % 2 === 0 ? colJacaranda : colJacarandaLit)
          : t.kind === "primavera"
            ? colPrimavera
            : (i % 2 === 0 ? colFoliage : colFoliageBright);

      poolTree.get(4000).addTreeCluster(t.x, 0.16, t.z, 1, 0.0, t.h, colParota, foliageCol, {
        seed: 1560 + i * 71,
        trunkSegs: 7,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.16,
      });
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. entrance_main (Monumental Zapopan Arco de Ingreso + Hollow 16m-Deep Vaulted Pasaje!)
  //    Aligned to +Z street front at localX = 0.0, localZ = +28.0
  //    Clear walkable aperture: X in [-2.70, +2.70] (5.40m >= 2.8m) x Y in [0.16, 6.36] (6.20m >= 3.4m)
  //    Hollow pasaje vestibule depth: Z = +28.0 -> +12.0 (16.0m >= 4.8m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "c156_arco_cantera");
    const poolWood = createPrimPool(grp, matTerraWood, "c156_arco_parota_trim");
    const poolIron = createPrimPool(grp, matIron, "c156_arco_bronzes");
    const poolGlow = createPrimPool(grp, matWarmGlow, "c156_arco_uplights");

    const mbSt = poolStone.get(16000);
    const mbWd = poolWood.get(4000);
    const mbIr = poolIron.get(4000);
    const mbGl = poolGlow.get(3000);

    // Threshold floor runner from Av. Hidalgo entry through entire 16m-deep vaulted pasaje
    mbSt.addBox(0.0, 0.165, 20.0, 6.20, 0.016, 17.6, colIvory, { groundY: 0.16 });
    mbSt.addBox(0.0, 0.169, 28.4, 6.60, 0.012, 1.8, colCanteraWarm, { groundY: 0.16 });

    // Front Monumental Zapopan Triumphal Arch (Arco de Ingreso) at Z = +28.0
    // Clear opening = 5.40m wide (X in [-2.70, +2.70]), springline Y = 4.6m, arch crown soffit Y = 7.3m!
    mbSt.addArch(0.0, 0.16, 27.6, 8.2, 8.5, 2.2, 1.4, 18, colCanteraLight, {
      keystone: true,
      spandrel: true,
      groundY: 0.16,
    });
    // Paired sculpted fluted triumphal columns & square pedestals flanking opening
    for (const s of [-1, 1]) {
      for (const zOff of [0.95, -0.85]) {
        const px = s * 3.70;
        const pz = 27.6 + zOff;
        mbSt.addBox(px, 0.86, pz, 1.04, 1.40, 1.04, colCanteraDeep, { groundY: 0.16 });
        mbSt.addBox(px, 1.62, pz, 1.18, 0.18, 1.18, colIvory, { groundY: 1.5 });
        mbSt.addCylinder(px, 1.71, pz, 0.42, 0.37, 6.50, 20, colCanteraLight, {
          flutes: 12,
          fluteDepth: 0.075,
          rings: 3,
          groundY: 1.7,
        });
        mbSt.addBox(px, 8.36, pz, 1.16, 0.34, 1.16, colIvory, { groundY: 8.1 });
      }
      // Side buttress piers tying arch to flanking facade wings (strictly outside X = ±2.70!)
      mbSt.addBox(s * 3.32, 4.46, 27.6, 1.22, 8.60, 2.60, colCanteraWarm, { groundY: 0.16 });
    }

    // Grand Zapopan Entablature, Stepped Attic & Heraldic Pediment Crest (Y = 8.66..17.6m — strictly above opening!)
    mbSt.addBox(0.0, 9.25, 27.6, 9.80, 1.20, 3.00, colCanteraLight, { groundY: 8.6 });
    mbSt.addCorniceProfile(0.0, 9.85, 27.6, 0, 0.52, null, colIvory, {
      wrapRect: [10.0, 3.15],
      height: 0.62,
      groundY: 9.8,
    });
    // Zapopan sculpted warm-bronze crest marquee plaque ("ZAPOPAN · AV. HIDALGO")
    mbIr.addBox(0.0, 9.26, 29.18, 5.40, 0.86, 0.14, colIronDark, { groundY: 8.8 });
    mbGl.addBox(0.0, 9.26, 29.26, 4.90, 0.48, 0.04, colAmber, { groundY: 8.9, aoStrength: 0.02 });

    // Second tier triumphal attic with triple arched bell-niche motif
    mbSt.addBox(0.0, 12.10, 27.6, 8.20, 3.40, 2.40, colCanteraWarm, { groundY: 10.4 });
    for (const ax of [-2.1, 0.0, 2.1]) {
      mbSt.addArch(ax, 10.75, 28.82, 1.65, 2.15, 0.36, 0.24, 12, colIvory, {
        keystone: true,
        spandrel: false,
        groundY: 10.7,
      });
      mbGl.addCylinder(ax, 11.45, 28.68, 0.22, 0.22, 0.65, 10, colOrange, { groundY: 11.4, aoStrength: 0.02 });
    }
    mbSt.addCorniceProfile(0.0, 13.80, 27.6, 0, 0.46, null, colCanteraLight, {
      wrapRect: [8.40, 2.60],
      height: 0.54,
      groundY: 13.8,
    });
    // Crown turret pediment & finial urns reaching Y = 17.6m
    mbSt.addBox(0.0, 15.10, 27.6, 4.40, 1.60, 1.85, colCanteraLight, { groundY: 14.3 });
    mbSt.addGabledRoof(0.0, 15.90, 27.6, 4.90, 1.10, 2.10, colTerracotta, { ridgeAlong: "z", groundY: 15.8 });
    mbIr.addCylinder(0.0, 17.08, 27.6, 0.08, 0.05, 0.52, 8, colBronze, { groundY: 17.0 });
    for (const sx of [-3.6, 3.6]) {
      mbSt.addLathe(sx, 14.34, 27.6, [[0.34, 0], [0.22, 0.30], [0.40, 0.72], [0.16, 1.10], [0.0, 1.32]], 12, colIvory, { groundY: 14.3 });
    }

    // Hollow 16m-Deep Walkable Vaulted Pasaje Vestibule (Z: +28.0 -> +12.0)
    // Side walls at X = ±3.10m, interior open archways & display niches, rear triumphal exit arch at Z = +12.0!
    for (const s of [-1, 1]) {
      mbSt.addBox(s * 3.16, 3.65, 19.6, 0.40, 7.00, 14.6, colCanteraLight, { groundY: 0.16 });
      // Interior wainscot & pilasters
      mbSt.addBox(s * 2.94, 0.90, 19.6, 0.12, 1.48, 14.4, colCanteraDeep, { groundY: 0.16 });
      for (const pz of [24.2, 20.0, 15.8]) {
        mbSt.addBox(s * 2.86, 3.20, pz, 0.24, 6.08, 0.48, colIvory, { groundY: 0.16 });
        // Warm amber interior wall sconces
        mbIr.addBox(s * 2.74, 2.70, pz, 0.14, 0.24, 0.16, colIronDark, { groundY: 2.5 });
        mbGl.addSphere(s * 2.70, 2.92, pz, 0.12, 0.16, 0.12, 6, 8, colAmber, { groundY: 2.7, aoStrength: 0.02 });
      }
      // Sculpted bronze heritage wall plaques / timber display benches inside vestibule
      mbWd.addBox(s * 2.55, 0.44, 22.1, 0.56, 0.12, 2.40, colParota, { groundY: 0.16 });
      mbIr.addBox(s * 2.55, 0.27, 21.1, 0.48, 0.22, 0.12, colIronDark, { groundY: 0.16 });
      mbIr.addBox(s * 2.55, 0.27, 23.1, 0.48, 0.22, 0.12, colIronDark, { groundY: 0.16 });
    }
    // Interior coffered barrel-vaulted ribs & ceiling strictly ABOVE Y = 6.5m
    for (const vz of [24.2, 20.0, 15.8, 12.2]) {
      mbSt.addArch(0.0, 4.40, vz, 6.6, 3.3, 0.72, 0.58, 14, colIvory, { spandrel: true, groundY: 4.4 });
    }
    mbWd.addBox(0.0, 7.66, 19.6, 6.80, 0.36, 15.6, colParota, { groundY: 7.4 });
    // Rear open archway portal facing central Paseo Hidalgo plaza (Z = +12.0)
    mbSt.addArch(0.0, 0.16, 12.2, 7.6, 8.2, 1.4, 1.1, 16, colCanteraLight, { keystone: true, spandrel: true, groundY: 0.16 });
    // Suspended brass pendant lanterns along vaulted axis
    for (const lz of [23.8, 19.6, 15.4]) {
      mbIr.addCylinder(0.0, 6.65, lz, 0.03, 0.03, 0.90, 6, colBronze, { groundY: 6.6 });
      mbGl.addSphere(0.0, 6.45, lz, 0.22, 0.28, 0.22, 6, 8, colAmber, { groundY: 6.2, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (+Z Stepped Wings flanking Arco + Side Colonial Portales)
  //    STRICTLY split left X in [-25, -3.2] and right X in [+3.2, +25] — ZERO obstruction!
  // =========================================================================
  const southWings = [
    { x0: -25.0, x1: -14.0, z0: 12.0, z1: 28.0, h: 10.6, floors: 3, col: colSalmonWall },
    { x0: -14.0, x1: -3.2, z0: 12.0, z1: 28.0, h: 13.6, floors: 4, col: colCanteraLight },
    { x0: 3.2, x1: 14.0, z0: 12.0, z1: 28.0, h: 13.8, floors: 4, col: colOchreWall },
    { x0: 14.0, x1: 25.0, z0: 12.0, z1: 28.0, h: 10.4, floors: 3, col: colIvory },
  ];

  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c156_south_walls");
    const poolStone = createPrimPool(grp, matCantera, "c156_south_cantera");
    const poolWood = createPrimPool(grp, matTerraWood, "c156_south_wood");
    const poolIron = createPrimPool(grp, matIron, "c156_south_iron");
    const poolGlass = createPrimPool(grp, matGlass, "c156_south_glass");
    const poolGlow = createPrimPool(grp, matWarmGlow, "c156_south_glow");

    for (const v of southWings) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;

      poolWall.get(200).addBox(cx, 0.16 + v.h * 0.5, cz, w, v.h, d, v.col, { groundY: 0.16 });
      // Stone dado base course (strictly confined to wing bounds!)
      poolStone.get(200).addBox(cx, 0.72, cz, w + 0.14, 1.12, d + 0.14, colCanteraDeep, { groundY: 0.16 });
      // Floor stringcourses + wrapping roofline cornice
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * (v.h / v.floors);
        poolStone.get(160).addBox(cx, fy, cz, w + 0.24, 0.22, d + 0.24, colCanteraLight, { groundY: fy });
      }
      poolStone.get(600).addCorniceProfile(cx, 0.16 + v.h - 0.34, cz, 0, 0.42, null, colIvory, {
        wrapRect: [w + 0.12, d + 0.12],
        height: 0.40,
        groundY: v.h,
      });

      // Windows & balconies on +Z Av. Hidalgo & -Z courtyard faces
      const bays = Math.max(2, Math.round(w / 3.8));
      for (let b = 0; b < bays; b++) {
        const bx = v.x0 + ((b + 0.5) / bays) * w;
        addGroundWindow(poolStone, poolIron, poolGlass, poolWood, bx, 0.16, v.z1, 0, 1, 2.3, 2.75, true);
        addGroundWindow(poolStone, poolIron, poolGlass, poolWood, bx, 0.16, v.z0, 0, -1, 2.3, 2.75, false);
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * (v.h / v.floors);
          addBalconyUnit(poolStone, poolWood, poolIron, poolGlass, poolGlow, bx, fy, v.z1, 0, 1, 1.9, f === 1);
          addBalconyUnit(poolStone, poolWood, poolIron, poolGlass, poolGlow, bx, fy, v.z0, 0, -1, 1.9, false);
        }
      }
    }

    // Outer West (X=-25) & East (X=+25) side faces of south block
    for (const [sx, v] of [[-1, southWings[0]], [1, southWings[3]]]) {
      const fx = sx * 25.0;
      for (const bz of [16.0, 20.0, 24.0]) {
        addGroundWindow(poolStone, poolIron, poolGlass, poolWood, fx, 0.16, bz, sx, 0, 2.2, 2.6, true);
        for (let f = 1; f < v.floors; f++) {
          addBalconyUnit(poolStone, poolWood, poolIron, poolGlass, poolGlow, fx, 0.16 + f * (v.h / v.floors), bz, sx, 0, 1.85, false);
        }
      }
    }

    // Flanking Colonial Side Portales (Colonnades connecting South & North blocks along X = ±22.25)
    for (const s of [-1, 1]) {
      const ix = s * 19.6;
      const ox = s * 25.0;
      const midX = s * 22.3;
      // Outer solid perimeter arcade wall with central side archway opening at Z = -1.5 (width 4.0m)
      for (const [z0, z1] of [[-14.0, -3.5], [0.5, 12.0]]) {
        const zl = z1 - z0;
        const zc = (z0 + z1) * 0.5;
        poolWall.get(160).addBox(ox - s * 0.25, 2.86, zc, 0.50, 5.40, zl, colCanteraWarm, { groundY: 0.16 });
      }
      // Arch bridge over side lane portal opening (Z in [-3.5, +0.5])
      poolStone.get(600).addArch(ox - s * 0.25, 0.16, -1.5, 4.0, 4.8, 0.58, 0.45, 12, colCanteraLight, {
        yaw: Math.PI * 0.5,
        keystone: true,
        groundY: 0.16,
      });
      // Inner colonnade facing Paseo Hidalgo courtyard (addArcadeRow rotated +-90deg!)
      poolStone.get(4000).addArcadeRow(ix, 0.16, -1.0, 6, 4.2, 5.2, 0.72, 0.62, colCanteraLight, {
        yaw: s > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        keystone: true,
        segs: 12,
        groundY: 0.16,
      });
      // Walkable deck slab roof / gallery walkway over side portales
      poolStone.get(200).addBox(midX, 5.46, -1.0, 5.8, 0.34, 26.2, colIvory, { groundY: 5.2 });
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (North 3-to-5-Story Zapopan Block with Ground Portales)
  //    X in [-25.0, +25.0], Z in [-34.5, -14.0]
  // =========================================================================
  const northWings = [
    { x0: -25.0, x1: -12.5, z0: -34.5, z1: -14.0, h: 11.2, floors: 3, col: colIvory },
    { x0: -12.5, x1: 12.5, z0: -34.5, z1: -14.0, h: 14.8, floors: 4, col: colCanteraWarm },
    { x0: 12.5, x1: 25.0, z0: -34.5, z1: -14.0, h: 12.6, floors: 3, col: colSalmonWall },
  ];

  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c156_north_walls");
    const poolStone = createPrimPool(grp, matCantera, "c156_north_cantera");
    const poolWood = createPrimPool(grp, matTerraWood, "c156_north_wood");
    const poolIron = createPrimPool(grp, matIron, "c156_north_iron");
    const poolGlass = createPrimPool(grp, matGlass, "c156_north_glass");
    const poolGlow = createPrimPool(grp, matWarmGlow, "c156_north_glow");

    for (const v of northWings) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;

      poolWall.get(200).addBox(cx, 0.16 + v.h * 0.5, cz, w, v.h, d, v.col, { groundY: 0.16 });
      poolStone.get(200).addBox(cx, 0.72, cz, w + 0.14, 1.12, d + 0.14, colCanteraDeep, { groundY: 0.16 });
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * (v.h / v.floors);
        poolStone.get(160).addBox(cx, fy, cz, w + 0.24, 0.22, d + 0.24, colCanteraLight, { groundY: fy });
      }
      poolStone.get(600).addCorniceProfile(cx, 0.16 + v.h - 0.34, cz, 0, 0.44, null, colIvory, {
        wrapRect: [w + 0.14, d + 0.14],
        height: 0.42,
        groundY: v.h,
      });

      const bays = Math.max(3, Math.round(w / 4.0));
      for (let b = 0; b < bays; b++) {
        const bx = v.x0 + ((b + 0.5) / bays) * w;
        addGroundWindow(poolStone, poolIron, poolGlass, poolWood, bx, 0.16, v.z0, 0, -1, 2.3, 2.75, true);
        addGroundWindow(poolStone, poolIron, poolGlass, poolWood, bx, 0.16, v.z1 + 0.02, 0, 1, 2.2, 2.8, false);
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * (v.h / v.floors);
          addBalconyUnit(poolStone, poolWood, poolIron, poolGlass, poolGlow, bx, fy, v.z1, 0, 1, 2.0, f === 1);
          addBalconyUnit(poolStone, poolWood, poolIron, poolGlass, poolGlow, bx, fy, v.z0, 0, -1, 2.0, false);
        }
      }
    }

    // Colonial Cantera Arcade (Portales) proudly lining the ground floor facing the central plaza (Z = -12.6)
    poolStone.get(4000).addArcadeRow(0.0, 0.16, -12.3, 10, 4.8, 5.2, 0.78, 0.68, colCanteraLight, {
      keystone: true,
      segs: 12,
      groundY: 0.16,
    });
    poolStone.get(200).addBox(0.0, 5.38, -13.15, 48.2, 0.36, 2.15, colIvory, { groundY: 5.2 });
    // Continuous upper wrought-iron terrace rail above portales
    poolIron.get(1200).addTube([[-24.0, 6.46, -12.12], [24.0, 6.46, -12.12]], 0.032, 5, colIronDark, { groundY: 5.5 });
    for (let x = -23.5; x <= 23.5; x += 1.18) {
      poolIron.get(60).addCylinder(x, 5.56, -12.12, 0.016, 0.016, 0.90, 4, colBronze, { groundY: 5.5, capTop: false, capBottom: false });
    }

    // Central raised Zapopan clock-pediment pavilion on North block (peaks at Y = 17.5m <= 18m!)
    poolStone.get(300).addBox(0.0, 15.66, -15.6, 8.8, 1.4, 3.2, colCanteraLight, { groundY: 14.8 });
    poolStone.get(200).addArch(0.0, 14.96, -13.9, 3.6, 2.2, 0.42, 0.30, 14, colIvory, { keystone: true, spandrel: true, groundY: 14.9 });
    // Forward-facing circular clock dial (+Z) with dark-iron bezel & 10:10 clock hands
    const clockY = 16.02;
    const clockZ = -13.66;
    const mbCg = poolGlow.get(120);
    const mbCi = poolIron.get(240);
    const dialSegs = 16;
    const dialR = 0.62;
    for (let k = 0; k < dialSegs; k++) {
      const a0 = (k / dialSegs) * Math.PI * 2;
      const a1 = ((k + 1) / dialSegs) * Math.PI * 2;
      mbCg.addFlatQuad(
        [0, clockY, clockZ],
        [Math.cos(a0) * dialR, clockY + Math.sin(a0) * dialR, clockZ],
        [Math.cos(a1) * dialR, clockY + Math.sin(a1) * dialR, clockZ],
        [Math.cos(a1) * dialR, clockY + Math.sin(a1) * dialR, clockZ],
        colAmber,
        { groundY: clockY, aoStrength: 0.02 }
      );
      mbCi.addTube(
        [
          [Math.cos(a0) * (dialR + 0.05), clockY + Math.sin(a0) * (dialR + 0.05), clockZ + 0.02],
          [Math.cos(a1) * (dialR + 0.05), clockY + Math.sin(a1) * (dialR + 0.05), clockZ + 0.02],
        ],
        0.055,
        5,
        colIronDark,
        { groundY: clockY }
      );
    }
    mbCi.addTube([[0, clockY, clockZ + 0.04], [-0.28, clockY + 0.22, clockZ + 0.04]], 0.028, 4, colIronDark, { groundY: clockY });
    mbCi.addTube([[0, clockY, clockZ + 0.05], [0.36, clockY + 0.28, clockZ + 0.05]], 0.022, 4, colIronDark, { groundY: clockY });

    // East/West end faces of North block
    for (const [sx, v] of [[-1, northWings[0]], [1, northWings[2]]]) {
      const fx = sx * 25.0;
      for (const bz of [-29.0, -24.0, -19.0]) {
        addGroundWindow(poolStone, poolIron, poolGlass, poolWood, fx, 0.16, bz, sx, 0, 2.3, 2.6, true);
        for (let f = 1; f < v.floors; f++) {
          addBalconyUnit(poolStone, poolWood, poolIron, poolGlass, poolGlow, fx, 0.16 + f * (v.h / v.floors), bz, sx, 0, 1.9, false);
        }
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Elastomeric & Teja Azoteas, Skylights, Solar Heaters, Tinacos & HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolRoof = createPrimPool(grp, matTerraWood, "c156_azotea_teja");
    const poolParapet = createPrimPool(grp, matStucco, "c156_azotea_parapets");
    const poolStone = createPrimPool(grp, matCantera, "c156_azotea_copings");
    const poolMetal = createPrimPool(grp, matIron, "c156_azotea_mep");
    const poolGlass = createPrimPool(grp, matGlass, "c156_azotea_skylights");

    const allVolumes = [...southWings, ...northWings];
    for (let vi = 0; vi < allVolumes.length; vi++) {
      const v = allVolumes[vi];
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const ry = 0.16 + v.h;
      const whiteRoof = vi % 2 === 1;

      // Waterproofed azotea slab
      poolParapet.get(160).addBox(cx, ry + 0.08, cz, w - 0.5, 0.16, d - 0.5, whiteRoof ? colIvory : colTerracotta, { groundY: ry });

      // 4-sided masonry parapet walls + cantera copings
      const ph = 0.96;
      const mbP = poolParapet.get(600);
      const mbS = poolStone.get(600);
      mbP.addBox(cx, ry + ph * 0.5, v.z1 - 0.18, w, ph, 0.34, v.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, v.z0 + 0.18, w, ph, 0.34, v.col, { groundY: ry });
      mbP.addBox(v.x0 + 0.18, ry + ph * 0.5, cz, 0.34, ph, d - 0.4, v.col, { groundY: ry });
      mbP.addBox(v.x1 - 0.18, ry + ph * 0.5, cz, 0.34, ph, d - 0.4, v.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.06, v.z1 - 0.18, w + 0.08, 0.10, 0.44, colCanteraLight, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.06, v.z0 + 0.18, w + 0.08, 0.10, 0.44, colCanteraLight, { groundY: ry });

      // Pitched terracotta barrel-tile (teja de barro) roof accents on lower stepped wings
      if (v.floors === 3) {
        poolRoof.get(4000).addPitchedTileRoof(cx, ry + 0.16, v.z1 - 3.6, w - 1.2, 1.35, 5.2, colClayBright, {
          ridgeAlong: "x",
          tilePitch: 0.72,
          maxCourses: 18,
          overhang: 0.30,
          groundY: ry,
        });
      }

      // Pyramid amber glass skylight
      mbS.addBox(cx, ry + 0.32, cz, 2.8, 0.34, 2.8, colCanteraLight, { groundY: ry });
      poolGlass.get(300).addLathe(cx, ry + 0.48, cz, [[1.65, 0], [0.95, 0.52], [0.0, 0.92]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.45,
      });

      // Zero-blue solar water heater collector bank (bronze/copper/dark steel frames + horizontal tank!)
      const shX = cx - w * 0.24;
      const shZ = cz - d * 0.22;
      const mbM = poolMetal.get(1600);
      mbM.addBox(shX, ry + 0.65, shZ, 2.6, 0.08, 1.8, colIronDark, { groundY: ry });
      mbM.addTube([[shX - 1.15, ry + 1.12, shZ - 0.62], [shX + 1.15, ry + 1.12, shZ - 0.62]], 0.26, 12, colBronze, { groundY: ry + 0.9 });
      mbM.addBox(shX - 0.95, ry + 0.62, shZ - 0.62, 0.12, 0.98, 0.14, colIronDark, { groundY: ry });
      mbM.addBox(shX + 0.95, ry + 0.62, shZ - 0.62, 0.12, 0.98, 0.14, colIronDark, { groundY: ry });
      for (let t = -3; t <= 3; t++) {
        mbM.addBox(shX + t * 0.32, ry + 0.88, shZ, 0.16, 0.08, 1.65, colTerracotta, { groundY: ry + 0.5 });
      }

      // Cylindrical rooftop tinaco on steel tripod stand
      const tx = cx + w * 0.24;
      const tz = cz - d * 0.24;
      mbM.addBox(tx, ry + 0.36, tz, 1.25, 0.48, 1.25, colIronDark, { groundY: ry });
      mbS.addLathe(tx, ry + 0.60, tz, [[0.56, 0], [0.60, 0.45], [0.56, 0.88], [0.24, 1.20], [0.0, 1.28]], 14, colRecinto, { groundY: ry + 0.5 });

      // Screened HVAC unit enclosure
      const hx = cx + w * 0.18;
      const hz = cz + d * 0.22;
      mbM.addBox(hx, ry + 0.58, hz, 1.85, 0.92, 1.35, colIvory, { groundY: ry });
      mbM.addRing(hx, ry + 1.04, hz, 0.24, 0.46, 0.06, 12, colIronDark, { groundY: ry + 1.0 });
    }

    // Terracotta barrel-tile roofs over both East/West side portales
    for (const s of [-1, 1]) {
      poolRoof.get(4000).addPitchedTileRoof(s * 22.3, 5.64, -1.0, 5.2, 1.15, 25.4, colClayBright, {
        ridgeAlong: "z",
        tilePitch: 0.78,
        maxCourses: 28,
        overhang: 0.30,
        groundY: 5.5,
      });
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Ornate Lamps, Bollards, Benches, Central Kiosk Plinth & Av. Hidalgo Signage)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "c156_lamps_bollards");
    const poolWood = createPrimPool(grp, matTerraWood, "c156_benches");
    const poolStone = createPrimPool(grp, matCantera, "c156_kiosk_plinth");
    const poolGlow = createPrimPool(grp, matWarmGlow, "c156_lantern_globes");

    const mbI = poolIron.get(16000);
    const mbW = poolWood.get(4000);
    const mbS = poolStone.get(4000);
    const mbG = poolGlow.get(6000);

    const addColonialLamp = (lx, lz, h = 4.6) => {
      mbI.addLathe(lx, 0.16, lz, [[0.24, 0], [0.22, 0.28], [0.13, 0.56], [0.09, h - 0.5], [0.14, h - 0.3]], 12, colIronDark, { groundY: 0.16 });
      mbG.addLathe(lx, 0.16 + h - 0.24, lz, [[0.0, 0.0], [0.20, 0.16], [0.26, 0.34], [0.14, 0.52], [0.0, 0.58]], 12, colAmber, { groundY: h, aoStrength: 0.02 });
      mbI.addCylinder(lx, 0.16 + h + 0.30, lz, 0.28, 0.05, 0.24, 10, colBronze, { groundY: h });
    };

    // Av. Hidalgo (+Z) boulevard lamps (strictly clear of Arco de Ingreso sightline)
    for (const lx of [-24.0, -16.5, -8.5, 8.5, 16.5, 24.0]) {
      addColonialLamp(lx, 34.4, 4.7);
    }
    // Central Paseo Hidalgo plaza lamps & rear lane lamps
    for (const [lx, lz] of [[-7.2, 6.2], [7.2, 6.2], [-7.2, -8.2], [7.2, -8.2], [-18.0, -37.2], [0.0, -37.2], [18.0, -37.2]]) {
      addColonialLamp(lx, lz, 4.4);
    }

    // Cast-iron protective bollards along Av. Hidalgo curb & corner crossings
    for (let bx = -27.0; bx <= 27.0; bx += 3.0) {
      if (Math.abs(bx) < 4.5) continue;
      mbI.addLathe(bx, 0.16, 35.15, [[0.11, 0], [0.09, 0.64], [0.11, 0.72], [0.07, 0.88], [0.0, 0.92]], 10, colIronDark, { groundY: 0.16 });
      mbG.addRing(bx, 0.84, 35.15, 0.075, 0.098, 0.05, 10, colOrange, { groundY: 0.8, aoStrength: 0.02 });
    }

    // Parota & wrought-iron Zapopan promenade benches (Av. Hidalgo + central plaza)
    const addBench = (bx, bz, yaw = 0) => {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [bx + lx * cy + lz * sy, ly, bz - lx * sy + lz * cy];
      mbW.addBox(...xf(0, 0.56, 0), 2.1, 0.08, 0.52, colParota, { yaw, groundY: 0.16 });
      mbW.addBox(...xf(0, 0.88, -0.22), 2.1, 0.34, 0.07, colParota, { yaw, groundY: 0.5 });
      for (const s of [-0.88, 0.88]) {
        mbI.addBox(...xf(s, 0.36, 0), 0.10, 0.40, 0.52, colIronDark, { yaw, groundY: 0.16 });
        mbI.addBox(...xf(s, 0.72, -0.22), 0.08, 0.52, 0.10, colIronDark, { yaw, groundY: 0.5 });
      }
    };
    for (const bx of [-17.5, -10.0, 10.0, 17.5]) addBench(bx, 31.2, 0);
    for (const [bx, bz, yw] of [[-7.6, -1.0, Math.PI * 0.5], [7.6, -1.0, -Math.PI * 0.5], [0, 8.2, Math.PI], [0, -9.8, 0]]) {
      addBench(bx, bz, yw);
    }

    // Central Paseo Hidalgo octagonal stone fountain/planter centerpiece (X=0, Z=-1.0)
    mbS.addRing(0, 0.16, -1.0, 1.85, 2.35, 0.62, 8, colCanteraLight, { groundY: 0.16, phase: Math.PI / 8 });
    mbS.addLathe(0, 0.16, -1.0, [[0.92, 0], [0.58, 0.65], [0.42, 1.25], [1.02, 1.55], [0.96, 1.72], [0.24, 1.78], [0.16, 2.35], [0.0, 2.58]], 14, colIvory, { groundY: 0.16 });
    mbG.addRing(0, 0.64, -1.0, 1.35, 1.82, 0.04, 12, colAmber, { groundY: 0.6, aoStrength: 0.04 });

    // Heritage Zapopan Centro & Av. Hidalgo street wayfinding totems
    for (const sx of [-4.9, 4.9]) {
      mbI.addBox(sx, 1.48, 34.4, 0.44, 2.64, 0.18, colJade, { groundY: 0.16 });
      mbI.addBox(sx, 2.86, 34.4, 0.52, 0.14, 0.24, colBronze, { groundY: 2.7 });
      mbG.addBox(sx, 2.28, 34.50, 0.34, 0.52, 0.03, colAmber, { groundY: 2.0, aoStrength: 0.02 });
      // Side street sign blade
      mbI.addBox(sx + (sx > 0 ? 0.56 : -0.56), 2.52, 34.4, 0.96, 0.26, 0.06, colIronDark, { groundY: 2.4 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble exact root hierarchy (NO mesh on root, NO duplicate node names!)
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childIndices = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 28,
        widthM: 5.4,
        heightM: 6.2,
        hollowDepthM: 16.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC156();
