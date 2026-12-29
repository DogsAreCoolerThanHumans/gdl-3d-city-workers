#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C149
 * Centro Historico Barrio Las Nueve Esquinas (Guadalajara, Jalisco)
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
const SHARD_ID = "C149";
const BUILDER_NAME = "build_C149.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Plaza de las Nueve Esquinas";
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

function buildC149() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C149_Barrio_Las_Nueve_Esquinas");

  // Warm Zero-Blue OLED Historic Guadalajara PBR Materials
  const matRoadStone = scene.addMaterial("Empedrado_Y_Asfalto_NueveEsquinas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_NueveEsquinas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Fachadas_Estuco_Colonial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Teja_Barro_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Colonial_Ambar", {
    baseColorFactor: [0.36, 0.28, 0.20, 1.0],
    metallicFactor: 0.22,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Plaza_NueveEsquinas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matAmberOled = scene.addMaterial("Faroles_Ambar_NueveEsquinas", {
    baseColorFactor: [1.0, 0.86, 0.52, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.58, 0.16],
    doubleSided: true,
  });

  // Palette anchored verbatim on WORK_QUEUE.json (#DFC5A2, #C9A173, #8E4B32, #3A3632, #2D6A4F, #FFB74D)
  // Plus complementary warm historic accents (strictly Zero-Blue!)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraWarm = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colTerraBright = hexToLinear("#A85838");
  const colBasalt = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2F2B28");
  const colCobbleWarm = hexToLinear("#5F4E42");
  const colCobbleDark = hexToLinear("#473C35");
  const colIvory = hexToLinear("#F0E6D6");
  const colOchre = hexToLinear("#D59B56");
  const colRoseClay = hexToLinear("#B56D52");
  const colParota = hexToLinear("#633A22");
  const colIron = hexToLinear("#26221F");
  const colBronze = hexToLinear("#A4713E");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3D7A52");
  const colPrimavera = hexToLinear("#E8A435");
  // Warm orchid-rose jacaranda blossoms (R=168 > B=104 -> strictly Zero-Blue!)
  const colOrchidBlossom = hexToLinear("#A85468");
  const colAmber = hexToLinear("#FFB74D");
  const colSafetyOrange = hexToLinear("#E87A14");
  const colCreamRoof = hexToLinear("#E6DAC6");

  // Exact Spatial Layout: 68.0 m (X: -34..+34) x 18.0 m (Y: 0..~17.9) x 92.0 m (Z: -46..+46)
  //   Central East-West Plaza de las Nueve Esquinas corridor: Z in [-5.8, +5.8] (11.6 m road/cobble plaza)
  //   Outer Streets: N (Z: -46.0..-40.8), S (Z: +40.8..+46.0), W (X: -34.0..-30.5), E (X: +30.5..+34.0)
  //   North Block Banqueta (0.160m): X in [-30.5, +30.5], Z in [-40.8, -5.8]
  //   South Block Banqueta (0.160m): X in [-30.5, +30.5], Z in [+5.8, +40.8]
  //   North Building Mass: X in [-27.0, +27.0], Z in [-37.0, -10.0] (5 stepped colonial volumes)
  //   South Building Mass: X in [-27.0, +27.0], Z in [+10.0, +37.0] (5 stepped colonial volumes)
  //   Open street-aligned entrance_main on +Z facade at (localX = 0.0, localZ = +37.0):
  //     Clear walkable opening X in [-1.92, +1.92] (3.84 m wide) x Y in [0.16, 4.38] (4.22 m high)
  //     Hollow vaulted foyer inside: X in [-4.6, +4.6], Z in [+30.6, +37.0] (6.40 m deep)

  const ENTRANCE_Z = 37.0;
  const ENTRANCE_HALF_W = 1.92;
  const ENTRANCE_TOP_Y = 4.38;

  const northVolumes = [
    { x0: -27.0, x1: -16.8, h: 10.2, floors: 3, col: colRoseClay, trim: colCanteraLight, pitched: true },
    { x0: -16.8, x1: -6.8, h: 13.4, floors: 4, col: colCanteraLight, trim: colCanteraWarm, pitched: false },
    { x0: -6.8, x1: 6.8, h: 15.8, floors: 4, col: colOchre, trim: colIvory, pitched: false, cupola: true },
    { x0: 6.8, x1: 16.8, h: 12.6, floors: 3, col: colTerraBright, trim: colCanteraLight, pitched: true },
    { x0: 16.8, x1: 27.0, h: 9.8, floors: 2, col: colIvory, trim: colCanteraWarm, pitched: false },
  ];

  const southVolumes = [
    { x0: -27.0, x1: -16.8, h: 9.8, floors: 2, col: colCanteraWarm, trim: colIvory, pitched: true },
    { x0: -16.8, x1: -6.8, h: 12.8, floors: 3, col: colIvory, trim: colCanteraWarm, pitched: false },
    { x0: -6.8, x1: 6.8, h: 16.0, floors: 4, col: colCanteraLight, trim: colTerra, pitched: false, gable: true },
    { x0: 6.8, x1: 16.8, h: 13.0, floors: 4, col: colRoseClay, trim: colCanteraLight, pitched: false },
    { x0: 16.8, x1: 27.0, h: 10.0, floors: 3, col: colOchre, trim: colIvory, pitched: true },
  ];

  // Shared helper: ornate colonial balcony facing (nx, nz)
  const addColonialBalcony = (pools, bx, by, bz, nx, nz, width = 2.15) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = pools.stone.get(220);
    const mbGl = pools.glass.get(120);
    const mbWd = pools.wood.get(180);
    const mbIr = pools.iron.get(700);
    const mbPl = pools.plant.get(240);

    // Recessed dark-amber double French door + carved cantera frame + wooden shutters
    mbGl.addBox(bx + nx * 0.04, by + 1.18, bz + nz * 0.04, width * 0.62, 2.24, 0.08, colAmber, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.08, by + 2.38, bz + nz * 0.08, width * 0.80, 0.22, 0.22, colCanteraLight, { yaw, groundY: by });
    for (const s of [-1, 1]) {
      const sxOff = s * (width * 0.42);
      mbWd.addBox(bx + nx * 0.07 + nz * sxOff, by + 1.18, bz + nz * 0.07 - nx * sxOff, 0.34, 2.20, 0.07, colParota, { yaw, groundY: by });
    }

    // Cantilevered cantera slab + twin corbel brackets
    mbSt.addBox(bx + nx * 0.44, by + 0.07, bz + nz * 0.44, width, 0.16, 0.86, colCanteraLight, { yaw, groundY: by });
    for (const s of [-1, 1]) {
      const cxOff = s * (width * 0.34);
      mbSt.addBox(bx + nx * 0.32 + nz * cxOff, by - 0.14, bz + nz * 0.32 - nx * cxOff, 0.18, 0.30, 0.56, colCanteraWarm, { yaw, groundY: by - 0.2 });
    }

    // Forged wrought-iron balustrade
    const hw = width * 0.46;
    const fx = bx + nx * 0.82;
    const fz = bz + nz * 0.82;
    const pL0 = [bx + nx * 0.06 - nz * hw, by + 0.98, bz + nz * 0.06 + nx * hw];
    const pL1 = [fx - nz * hw, by + 0.98, fz + nx * hw];
    const pR1 = [fx + nz * hw, by + 0.98, fz - nx * hw];
    const pR0 = [bx + nx * 0.06 + nz * hw, by + 0.98, bz + nz * 0.06 - nx * hw];
    mbIr.addTube([pL0, pL1, pR1, pR0], 0.022, 6, colIron, { groundY: by });
    for (let i = -3; i <= 3; i++) {
      const t = (i + 3) / 6;
      const sx = pL1[0] + (pR1[0] - pL1[0]) * t;
      const sz = pL1[2] + (pR1[2] - pL1[2]) * t;
      mbIr.addCylinder(sx, by + 0.15, sz, 0.014, 0.014, 0.83, 5, colIron, {
        groundY: by,
        capTop: false,
        capBottom: false,
      });
    }

    // Small terracotta planter with trailing greenery on one side
    const px = bx + nx * 0.56 + nz * (hw * 0.58);
    const pz = bz + nz * 0.56 - nx * (hw * 0.58);
    mbWd.addBox(px, by + 0.28, pz, 0.52, 0.24, 0.26, colTerra, { yaw, groundY: by });
    mbPl.addSphere(px, by + 0.46, pz, 0.18, 0.14, 0.16, 5, 7, colFoliage, { groundY: by + 0.2 });
  };

  // Shared helper: ground-floor recessed colonial window or porton doorway
  const addGroundOpening = (pools, wx, wz, nx, nz, isPorton = false) => {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      pools.wood.get(200).addBox(wx + nx * 0.06, 1.62, wz + nz * 0.06, 3.30, 2.90, 0.12, colParota, { yaw, groundY: 0.16 });
      pools.stone.get(180).addBox(wx + nx * 0.14, 3.16, wz + nz * 0.14, 3.80, 0.26, 0.34, colCanteraLight, { yaw, groundY: 2.9 });
      for (const s of [-1, 1]) {
        const px = wx + nx * 0.12 + nz * (s * 1.78);
        const pz = wz + nz * 0.12 - nx * (s * 1.78);
        pools.stone.get(120).addBox(px, 1.62, pz, 0.28, 2.92, 0.30, colCanteraWarm, { yaw, groundY: 0.16 });
      }
    } else {
      pools.glass.get(120).addBox(wx + nx * 0.04, 1.88, wz + nz * 0.04, 2.00, 2.55, 0.08, colAmber, { yaw, groundY: 0.16 });
      pools.iron.get(160).addBox(wx + nx * 0.09, 1.88, wz + nz * 0.09, 2.12, 0.06, 0.12, colIron, { yaw, groundY: 1.5 });
      pools.iron.get(160).addBox(wx + nx * 0.09, 1.88, wz + nz * 0.09, 0.06, 2.55, 0.12, colIron, { yaw, groundY: 0.16 });
      pools.stone.get(160).addBox(wx + nx * 0.14, 3.24, wz + nz * 0.14, 2.42, 0.22, 0.28, colCanteraLight, { yaw, groundY: 3.0 });
      pools.stone.get(120).addBox(wx + nx * 0.12, 0.44, wz + nz * 0.12, 2.24, 0.44, 0.24, colCanteraWarm, { yaw, groundY: 0.16 });
    }
  };

  // Shared helper: build a 5-volume stepped colonial block (North or South)
  const buildBlock = (grpName, volumes, zMin, zMax, hasMainEntranceCutout) => {
    const grp = scene.createMeshGroup(grpName);
    const pools = {
      wall: createPrimPool(grp, matStucco, `${grpName}_walls`),
      stone: createPrimPool(grp, matCantera, `${grpName}_cantera_trim`),
      wood: createPrimPool(grp, matTerraWood, `${grpName}_shutters_doors`),
      iron: createPrimPool(grp, matIronBronze, `${grpName}_wrought_iron`),
      glass: createPrimPool(grp, matWarmGlass, `${grpName}_windows`),
      plant: createPrimPool(grp, matBotanical, `${grpName}_balcony_greens`),
      glow: createPrimPool(grp, matAmberOled, `${grpName}_sconces`),
    };

    const depth = zMax - zMin;
    const zMid = (zMin + zMax) * 0.5;
    const isMainOpening = (x, y) =>
      hasMainEntranceCutout && Math.abs(x) <= ENTRANCE_HALF_W && y <= ENTRANCE_TOP_Y;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = Math.max(12, Math.round(w * 1.4));
      const nvY = Math.max(10, Math.round(vol.h * 1.1));

      // +Z face
      addParametricPatch(
        pools.wall,
        nuX,
        nvY,
        (u, v) => [vol.x0 + u * w, 0.16 + v * vol.h, zMax],
        (u, v) => (0.16 + v * vol.h < 1.10 ? colBasalt : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: hasMainEntranceCutout
            ? (uMid, vMid) => isMainOpening(vol.x0 + uMid * w, 0.16 + vMid * vol.h)
            : null,
        }
      );

      // -Z face
      addParametricPatch(
        pools.wall,
        nuX,
        nvY,
        (u, v) => [vol.x1 - u * w, 0.16 + v * vol.h, zMin],
        (u, v) => (0.16 + v * vol.h < 1.10 ? colBasalt : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Internal party/end walls so stepped roofs & side profiles read solidly in 3D
      const mbW = pools.wall.get(400);
      mbW.addBox(vol.x0 + 0.14, 0.16 + vol.h * 0.5, zMid, 0.28, vol.h, depth, vol.col, { groundY: 0.16 });
      mbW.addBox(vol.x1 - 0.14, 0.16 + vol.h * 0.5, zMid, 0.28, vol.h, depth, vol.col, { groundY: 0.16 });

      // Floor stringcourses + roofline mitered cornice wrap (split around entrance_main aperture!)
      const mbSt = pools.stone.get(1800);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        const hitsDoor = hasMainEntranceCutout && fy < ENTRANCE_TOP_Y + 0.25 && vol.x0 < ENTRANCE_HALF_W && vol.x1 > -ENTRANCE_HALF_W;
        if (hitsDoor) {
          const leftW = -ENTRANCE_HALF_W - 0.14 - vol.x0;
          const rightW = vol.x1 - (ENTRANCE_HALF_W + 0.14);
          if (leftW > 0.2) mbSt.addBox(vol.x0 + leftW * 0.5, fy, zMax + 0.11, leftW, 0.18, 0.26, vol.trim, { groundY: 2.5 });
          if (rightW > 0.2) mbSt.addBox(vol.x1 - rightW * 0.5, fy, zMax + 0.11, rightW, 0.18, 0.26, vol.trim, { groundY: 2.5 });
        } else {
          mbSt.addBox(cx, fy, zMax + 0.11, w + 0.12, 0.18, 0.26, vol.trim, { groundY: 2.5 });
        }
        mbSt.addBox(cx, fy, zMin - 0.11, w + 0.12, 0.18, 0.26, vol.trim, { groundY: 2.5 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.34, zMid, 0, 0.36, null, vol.trim, {
        wrapRect: [w + 0.10, depth + 0.10],
        height: 0.36,
        groundY: vol.h,
      });

      // Corner vertical pilasters along +Z and -Z faces
      for (const px of [vol.x0 + 0.22, vol.x1 - 0.22]) {
        mbSt.addBox(px, 0.16 + vol.h * 0.5, zMax + 0.09, 0.36, vol.h, 0.20, vol.trim, { groundY: 0.16 });
        mbSt.addBox(px, 0.16 + vol.h * 0.5, zMin - 0.09, 0.36, vol.h, 0.20, vol.trim, { groundY: 0.16 });
      }
    }

    // Colonial ground-floor arched portales overlooking central Plaza de las Nueve Esquinas!
    const plazaZ = hasMainEntranceCutout ? zMin - 0.55 : zMax + 0.55;
    pools.stone.get(4200).addArcadeRow(0.0, 0.16, plazaZ, 12, 4.2, 4.35, 1.05, 0.62, colCanteraLight, {
      segs: 10,
      keystone: true,
      groundY: 0.16,
    });
    // Plaza arcade warm pendant sconces centered inside alternating arch bays
    for (const bx of [-18.9, -10.5, -2.1, 2.1, 10.5, 18.9]) {
      pools.glow.get(120).addSphere(bx, 3.30, plazaZ, 0.11, 0.14, 0.11, 5, 7, colAmber, {
        groundY: 3.1,
        aoStrength: 0.02,
      });
    }

    // Outer end faces (-X and +X)
    const mbSide = pools.wall.get(400);
    mbSide.addBox(-27.0, 0.16 + volumes[0].h * 0.5, zMid, 0.18, volumes[0].h, depth, volumes[0].col, { groundY: 0.16 });
    mbSide.addBox(27.0, 0.16 + volumes[4].h * 0.5, zMid, 0.18, volumes[4].h, depth, volumes[4].col, { groundY: 0.16 });

    // Ground openings on exterior +Z / -Z street faces (clear of entrance_main at X=0!)
    const streetZ = hasMainEntranceCutout ? zMax : zMin;
    const streetNz = hasMainEntranceCutout ? 1 : -1;
    addGroundOpening(pools, -19.5, streetZ, 0, streetNz, true);
    addGroundOpening(pools, 19.5, streetZ, 0, streetNz, true);
    for (const wx of [-24.2, -13.8, -9.8, -4.6, 4.6, 9.8, 13.8, 24.2]) {
      addGroundOpening(pools, wx, streetZ, 0, streetNz, false);
    }

    // Ground openings facing inward aligned strictly with arcade arch bay centers
    const innerZ = hasMainEntranceCutout ? zMin : zMax;
    const innerNz = hasMainEntranceCutout ? -1 : 1;
    for (const wx of [-23.1, -14.7, -6.3, -2.1, 2.1, 6.3, 14.7, 23.1]) {
      addGroundOpening(pools, wx, innerZ, 0, innerNz, Math.abs(wx) === 2.1);
    }

    // Upper-story colonial balconies on +Z, -Z, +X, and -X
    const balcXs = [-23.8, -19.8, -13.8, -9.6, -4.4, 0.0, 4.4, 9.6, 13.8, 19.8, 23.8];
    for (const x of balcXs) {
      const vol = volumes.find((v) => x >= v.x0 && x <= v.x1) || volumes[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (hasMainEntranceCutout && Math.abs(x) < 2.8 && fy < 5.0) continue; // clear of entrance_main marquee!
        addColonialBalcony(pools, x, fy, zMax, 0, 1, Math.abs(x) < 1.0 ? 2.45 : 2.05);
        addColonialBalcony(pools, x, fy, zMin, 0, -1, 2.05);
      }
    }

    for (const bz of [zMin + 6.0, zMid, zMax - 6.0]) {
      addGroundOpening(pools, -27.0, bz, -1, 0, false);
      addGroundOpening(pools, 27.0, bz, 1, 0, false);
      for (let f = 1; f < Math.min(volumes[0].floors, 3); f++) {
        addColonialBalcony(pools, -27.0, 0.16 + f * (volumes[0].h / volumes[0].floors), bz, -1, 0, 1.95);
      }
      for (let f = 1; f < Math.min(volumes[4].floors, 3); f++) {
        addColonialBalcony(pools, 27.0, 0.16 + f * (volumes[4].h / volumes[4].floors), bz, 1, 0, 1.95);
      }
    }

    return scene.addNode({ name: grpName, mesh: grp.index });
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Y = 0.0000 road base + 0.160m raised banquetas & curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoadStone, "nueve_esquinas_roads");
    const poolWalk = createPrimPool(grp, matCantera, "nueve_esquinas_banqueta_016m");
    const poolMark = createPrimPool(grp, matStucco, "nueve_esquinas_crosswalks");
    const poolIron = createPrimPool(grp, matIronBronze, "nueve_esquinas_manholes");

    // Full lot base slab strictly grounded at Y = 0.0000 m (68m x 92m)
    poolRoad.get(64).addBox(0, 0.007, 0, 68.0, 0.014, 92.0, colAsphalt, { groundY: 0.0 });

    // Central Plaza de las Nueve Esquinas cobblestone/porphyry avenue (Z: -5.8..+5.8, X: -34..+34)
    addParametricPatch(
      poolRoad,
      68,
      14,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -5.8 + v * 11.6;
        const crown = 0.018 * Math.sin(v * Math.PI);
        const cobble = 0.009 * Math.abs(Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 7));
        return [x, 0.015 + crown + cobble, z];
      },
      (u, v) => {
        const dist = Math.hypot((u - 0.5) * 68.0, (v - 0.5) * 11.6);
        if (dist < 4.8) return (Math.floor(dist * 2) % 2 === 0) ? colCanteraWarm : colTerra;
        return (Math.floor(u * 34) + Math.floor(v * 7)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 6 }
    );

    // Outer N/S asphalt street ribbons with subtle cobble gutter shoulders
    for (const [z0, z1] of [[-46.0, -40.8], [40.8, 46.0]]) {
      addParametricPatch(
        poolRoad,
        48,
        8,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = z0 + v * (z1 - z0);
          return [x, 0.014 + 0.012 * Math.sin(v * Math.PI), z];
        },
        (u, v) => (v < 0.16 || v > 0.84 ? colCobbleDark : colAsphalt),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 2.6 }
      );
    }

    // Two 0.160m Raised Banquetas (North: Z -40.8..-5.8, South: Z +5.8..+40.8) with beveled basalt curbs
    const isCornerSlope = (x, z) =>
      Math.abs(x) > 28.0 && (z > 38.4 || z < -38.4 || (z > 5.8 && z < 8.4) || (z < -5.8 && z > -8.4));
    const isApronZone = (x, z) =>
      (z > 37.0 && (Math.abs(x + 19.5) < 2.2 || Math.abs(x - 19.5) < 2.2)) ||
      (z < -37.0 && (Math.abs(x + 19.5) < 2.2 || Math.abs(x - 19.5) < 2.2));

    const walkY = (x, z, edgeZ0, edgeZ1) => {
      if (isCornerSlope(x, z)) {
        const tx = clamp((30.5 - Math.abs(x)) / 2.5, 0, 1);
        const tz = Math.min(clamp(Math.abs(z - edgeZ0) / 2.5, 0, 1), clamp(Math.abs(edgeZ1 - z) / 2.5, 0, 1));
        return 0.018 + 0.142 * Math.min(1, (tx + tz) * 0.65);
      }
      if (isApronZone(x, z)) {
        const tz = Math.min(clamp(Math.abs(z - edgeZ0) / 3.6, 0, 1), clamp(Math.abs(edgeZ1 - z) / 3.6, 0, 1));
        return 0.018 + 0.142 * tz;
      }
      return 0.160;
    };

    for (const [z0, z1] of [[-40.8, -5.8], [5.8, 40.8]]) {
      addParametricPatch(
        poolWalk,
        48,
        24,
        (u, v) => {
          const x = -30.5 + u * 61.0;
          const z = z0 + v * (z1 - z0);
          return [x, walkY(x, z, z0, z1), z];
        },
        (u, v, p) => {
          if (p[1] < 0.145) return colCanteraLight;
          if (v < 0.06 || v > 0.94 || u < 0.03 || u > 0.97) return colBasalt;
          return (Math.floor(u * 24) + Math.floor(v * 14)) % 2 === 0 ? colCanteraLight : colCanteraWarm;
        },
        { groundY: 0.0, uvScaleU: 30, uvScaleV: 17 }
      );

      // Beveled perimeter basalt curb blocks (raised 0.160m)
      const mbCb = poolWalk.get(1600);
      mbCb.addBox(0, 0.080, z0 + 0.12, 61.0, 0.160, 0.24, colBasalt, { groundY: 0.0 });
      mbCb.addBox(0, 0.080, z1 - 0.12, 61.0, 0.160, 0.24, colBasalt, { groundY: 0.0 });
      mbCb.addBox(-30.38, 0.080, (z0 + z1) * 0.5, 0.24, 0.160, z1 - z0, colBasalt, { groundY: 0.0 });
      mbCb.addBox(30.38, 0.080, (z0 + z1) * 0.5, 0.24, 0.160, z1 - z0, colBasalt, { groundY: 0.0 });
    }

    // Pedestrian zebra crosswalks (warm ivory stone blocks) & cast-iron manhole lids
    const mbMk = poolMark.get(3200);
    for (const cx of [-26.5, 0.0, 26.5]) {
      for (let k = -4; k <= 4; k++) {
        mbMk.addBox(cx, 0.036, k * 1.15, 2.8, 0.012, 0.52, colIvory, { groundY: 0.0 });
      }
    }
    for (const cx of [-26.0, 26.0]) {
      for (let k = 0; k < 5; k++) {
        mbMk.addBox(cx, 0.028, 41.6 + k * 0.9, 2.4, 0.012, 0.44, colIvory, { groundY: 0.0 });
        mbMk.addBox(cx, 0.028, -41.6 - k * 0.9, 2.4, 0.012, 0.44, colIvory, { groundY: 0.0 });
      }
    }
    for (const [mx, mz] of [[-14.0, 2.8], [14.0, -2.8], [-11.0, 43.4], [11.0, -43.4]]) {
      poolIron.get(180).addCylinder(mx, 0.018, mz, 0.44, 0.42, 0.022, 16, colIron, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 ADA tactile amber warning pads at all block corners)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolPad = createPrimPool(grp, matAmberOled, "nueve_esquinas_tactile_domes");
    const poolApron = createPrimPool(grp, matCantera, "nueve_esquinas_ramp_cheeks");

    const mbT = poolPad.get(12000);
    const mbA = poolApron.get(2000);
    const corners = [
      [-29.2, -39.5, -1, -1], [29.2, -39.5, 1, -1],
      [-29.2, -7.1, -1, 1], [29.2, -7.1, 1, 1],
      [-29.2, 7.1, -1, -1], [29.2, 7.1, 1, -1],
      [-29.2, 39.5, -1, 1], [29.2, 39.5, 1, 1],
    ];
    for (const [cx, cz, sx, sz] of corners) {
      // Beveled concrete cheek curb & warm amber truncated dome tile pad
      mbA.addBox(cx - sx * 0.85, 0.09, cz, 0.24, 0.14, 1.50, colCanteraLight, { groundY: 0.0 });
      mbA.addBox(cx, 0.09, cz - sz * 0.80, 1.55, 0.14, 0.24, colCanteraLight, { groundY: 0.0 });
      mbT.addBox(cx, 0.098, cz, 1.45, 0.024, 1.32, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbT.addCylinder(cx + ix * 0.24, 0.110, cz + iz * 0.22, 0.036, 0.024, 0.020, 6, colSafetyOrange, {
            groundY: 0.09,
            capBottom: false,
          });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 recessed cochera aprons with trench drains & flared cheeks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolStone = createPrimPool(grp, matCantera, "nueve_esquinas_aprons");
    const poolGrate = createPrimPool(grp, matIronBronze, "nueve_esquinas_drains");

    const mbS = poolStone.get(2000);
    const mbG = poolGrate.get(3000);
    for (const [ax, az, dirZ] of [[-19.5, 38.9, 1], [19.5, 38.9, 1], [-19.5, -38.9, -1], [19.5, -38.9, -1]]) {
      // Sloped driveway apron wedge (lower at street edge, rising cleanly to 0.160m at facade, +Y normal)
      const q0 = [ax - 2.1, 0.022, az + dirZ * 1.9];
      const q1 = [ax + 2.1, 0.022, az + dirZ * 1.9];
      const q2 = [ax + 2.1, 0.162, az - dirZ * 1.8];
      const q3 = [ax - 2.1, 0.162, az - dirZ * 1.8];
      if (dirZ > 0) {
        mbS.addFlatQuad(q0, q1, q2, q3, colBasalt, { groundY: 0.0 });
      } else {
        mbS.addFlatQuad(q3, q2, q1, q0, colBasalt, { groundY: 0.0 });
      }
      // Flared stone curb cheeks flanking the recessed apron
      for (const s of [-1, 1]) {
        mbS.addBox(ax + s * 2.25, 0.088, az, 0.30, 0.156, 3.60, colCanteraWarm, { groundY: 0.0 });
        mbG.addCylinder(ax + s * 2.45, 0.15, az + dirZ * 1.4, 0.075, 0.068, 0.80, 10, colIron, { groundY: 0.15 });
      }
      // Trench drain grate slats near threshold
      const gz = az - dirZ * 1.3;
      for (let k = -4; k <= 4; k++) {
        mbG.addBox(ax + k * 0.42, 0.164, gz, 0.18, 0.018, 0.32, colIron, { groundY: 0.15 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (14 sidewalk tree pits strictly off-asphalt)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matCantera, "nueve_esquinas_tree_rings");
    const poolGrate = createPrimPool(grp, matIronBronze, "nueve_esquinas_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "nueve_esquinas_trees");

    // Strictly inside 0.160m banquetas, clear of X=0 entrance_main & X=±19.5 driveways!
    const pits = [
      // South banqueta +Z (Z = +39.0)
      [-25.4, 39.0], [-12.2, 39.0], [-6.8, 39.0], [6.8, 39.0], [12.2, 39.0], [25.4, 39.0],
      // Central Plaza edges (Z = +7.8 and Z = -7.8)
      [-23.5, 7.8], [-11.5, 7.8], [11.5, 7.8], [23.5, 7.8],
      [-23.5, -7.8], [-11.5, -7.8], [11.5, -7.8], [23.5, -7.8],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz] = pits[i];
      poolWell.get(512).addRing(tx, 0.16, tz, 0.72, 1.02, 0.22, 14, colCanteraWarm, { groundY: 0.16 });
      poolGrate.get(512).addRing(tx, 0.168, tz, 0.28, 0.70, 0.02, 14, colIron, { groundY: 0.16 });

      const canopyCol = i % 3 === 0 ? colOrchidBlossom : i % 3 === 1 ? colPrimavera : colJade;
      poolTrees.get(3200).addTreeCluster(
        tx,
        0.16,
        tz,
        1,
        0.4,
        7.6 + (i % 3) * 0.85,
        colParota,
        canopyCol,
        {
          seed: 1490 + i * 37,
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
  // 5 & 6. North_Facade_Block_Stepped & South_Facade_Block_Stepped
  // =========================================================================
  nodeMap.set("North_Facade_Block_Stepped", buildBlock("North_Facade_Block_Stepped", northVolumes, -37.0, -10.0, false));
  nodeMap.set("South_Facade_Block_Stepped", buildBlock("South_Facade_Block_Stepped", southVolumes, 10.0, 37.0, true));

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal at localX = 0.0, localZ = +37.0)
  //    Opening: X in [-1.92, +1.92] (3.84m >= 2.8m) x Y in [0.16, 4.38] (4.22m >= 3.4m)
  //    Hollow vestibule: X in [-4.6, +4.6], Z in [+30.6, +37.0] (6.40m >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "nueve_esquinas_portal_stone");
    const poolWood = createPrimPool(grp, matTerraWood, "nueve_esquinas_portal_wood");
    const poolIron = createPrimPool(grp, matIronBronze, "nueve_esquinas_portal_iron");
    const poolGlass = createPrimPool(grp, matWarmGlass, "nueve_esquinas_portal_doors");
    const poolGlow = createPrimPool(grp, matAmberOled, "nueve_esquinas_portal_lights");

    const mbSt = poolStone.get(5000);
    const mbWd = poolWood.get(3000);
    const mbIr = poolIron.get(3000);
    const mbGl = poolGlass.get(1000);
    const mbOl = poolGlow.get(2500);

    // Threshold stone mat at Y = 0.163m
    mbSt.addBox(0.0, 0.163, ENTRANCE_Z + 0.55, 4.60, 0.012, 1.50, colCanteraLight, { groundY: 0.16 });

    // Flanking fluted cantera columns & jamb pilasters strictly outside X in [-1.92, +1.92]
    for (const s of [-1, 1]) {
      mbSt.addBox(s * 2.08, 2.28, ENTRANCE_Z - 0.10, 0.30, 4.24, 0.68, colCanteraLight, { groundY: 0.16 });
      mbSt.addCylinder(s * 2.38, 0.16, ENTRANCE_Z + 0.34, 0.30, 0.27, 4.26, 18, colCanteraWarm, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      mbSt.addBox(s * 2.38, 4.54, ENTRANCE_Z + 0.34, 0.72, 0.28, 0.72, colCanteraLight, { groundY: 4.3 });

      // Swung-open parota double doors parked flush inside side jambs (clear of central aperture!)
      mbWd.addBox(s * 1.80, 2.10, ENTRANCE_Z - 0.88, 0.07, 3.80, 1.52, colParota, { groundY: 0.16 });
      mbGl.addBox(s * 1.75, 2.40, ENTRANCE_Z - 0.88, 0.03, 2.10, 1.00, colAmber, { groundY: 1.0 });
      mbIr.addCylinder(s * 1.71, 1.15, ENTRANCE_Z - 1.28, 0.018, 0.018, 1.35, 8, colBronze, { groundY: 1.0 });
    }

    // Proud upper transom lintel + colonial marquee canopy strictly ABOVE Y = 4.38 m!
    mbSt.addBox(0.0, 4.60, ENTRANCE_Z + 0.10, 5.80, 0.42, 0.72, colCanteraLight, { groundY: 4.38 });
    mbIr.addBox(0.0, 4.62, ENTRANCE_Z + 1.05, 5.20, 0.24, 2.10, colIron, { groundY: 4.38 });
    for (let k = -9; k <= 9; k++) {
      mbWd.addBox(k * 0.25, 4.46, ENTRANCE_Z + 1.05, 0.10, 0.06, 1.94, colTerraBright, { groundY: 4.4 });
    }
    mbIr.addBox(0.0, 5.02, ENTRANCE_Z + 2.02, 4.20, 0.42, 0.12, colIron, { groundY: 4.8 });
    mbOl.addBox(0.0, 5.02, ENTRANCE_Z + 2.10, 3.86, 0.24, 0.03, colAmber, { groundY: 4.8, aoStrength: 0.02 });

    // Hollow 6.4m-deep Furnished Colonial Vestibule (X: -4.6..+4.6, Z: +30.6..+37.0)
    addParametricPatch(
      poolStone,
      18,
      12,
      (u, v) => [-4.6 + u * 9.2, 0.162, 37.0 - v * 6.4],
      (u, v) => ((Math.floor(u * 9) + Math.floor(v * 6)) % 2 === 0 ? colCanteraLight : colTerra),
      { groundY: 0.16, uvScaleU: 4.6, uvScaleV: 3.2 }
    );
    // Beamed Parota Ceiling (Y = 4.65m)
    mbWd.addBox(0.0, 4.68, 33.8, 9.2, 0.16, 6.4, colParota, { groundY: 4.4 });
    for (let bz = 31.4; bz <= 36.2; bz += 1.2) {
      mbWd.addBox(0.0, 4.52, bz, 9.0, 0.22, 0.18, colTerra, { groundY: 4.4 });
    }
    // Interior West, East & Rear North walls enclosing the vestibule
    mbSt.addBox(-4.52, 2.42, 33.8, 0.20, 4.52, 6.4, colCanteraLight, { groundY: 0.16 });
    mbSt.addBox(4.52, 2.42, 33.8, 0.20, 4.52, 6.4, colCanteraLight, { groundY: 0.16 });
    mbSt.addBox(0.0, 2.42, 30.68, 9.2, 4.52, 0.20, colCanteraWarm, { groundY: 0.16 });

    // Host podium on West (X = -3.1) & colonial bench on East (X = +3.1) -> central 3.8m lane wide open!
    mbWd.addBox(-3.1, 0.68, 33.8, 1.30, 1.04, 1.90, colParota, { groundY: 0.16 });
    mbSt.addBox(-3.1, 1.24, 33.8, 1.44, 0.08, 2.04, colCanteraLight, { groundY: 1.1 });
    mbWd.addBox(3.3, 0.44, 33.8, 0.72, 0.54, 2.60, colTerraBright, { groundY: 0.16 });

    // Rear tall arched patio doors inside vestibule at Z = +30.82
    for (const dx of [-1.25, 1.25]) {
      mbWd.addBox(dx, 1.65, 30.82, 1.25, 2.95, 0.10, colParota, { groundY: 0.16 });
      mbIr.addBox(dx, 1.65, 30.88, 1.02, 2.65, 0.04, colBronze, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.45, 30.84, 3.90, 0.08, 0.06, colAmber, { groundY: 3.3, aoStrength: 0.02 });

    // Twin warm amber hanging lanterns inside vestibule
    for (const lz of [32.4, 35.1]) {
      mbIr.addCylinder(0.0, 3.82, lz, 0.022, 0.022, 0.78, 6, colIron, { groundY: 3.7 });
      mbOl.addRing(0.0, 3.74, lz, 0.56, 0.64, 0.07, 18, colAmber, { groundY: 3.6, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 roofs: pitched barrel tiles, parapets, skylights, solar, HVAC, tinacos, cupola)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerraWood, "nueve_esquinas_roof_decks");
    const poolStone = createPrimPool(grp, matCantera, "nueve_esquinas_parapets");
    const poolMetal = createPrimPool(grp, matIronBronze, "nueve_esquinas_hvac_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "nueve_esquinas_skylights");

    const buildBlockRoofs = (volumes, zMin, zMax, seedOffset) => {
      const depth = zMax - zMin;
      const zMid = (zMin + zMax) * 0.5;
      for (let i = 0; i < volumes.length; i++) {
        const vol = volumes[i];
        const w = vol.x1 - vol.x0;
        const cx = (vol.x0 + vol.x1) * 0.5;
        const ry = 0.16 + vol.h;
        const mbD = poolDeck.get(3200);
        const mbS = poolStone.get(1600);
        const mbM = poolMetal.get(2200);

        // Flat waterproofed elastomeric ivory / terracotta roof slab
        mbD.addBox(cx, ry + 0.05, zMid, w - 0.16, 0.10, depth - 0.16, vol.pitched ? colTerra : colCreamRoof, { groundY: ry });

        // Perimeter masonry parapets & stone copings
        const ph = 0.90;
        mbS.addBox(cx, ry + ph * 0.5, zMax - 0.16, w, ph, 0.28, vol.trim, { groundY: ry });
        mbS.addBox(cx, ry + ph * 0.5, zMin + 0.16, w, ph, 0.28, vol.trim, { groundY: ry });
        mbS.addBox(vol.x0 + 0.16, ry + ph * 0.5, zMid, 0.28, ph, depth - 0.30, vol.trim, { groundY: ry });
        mbS.addBox(vol.x1 - 0.16, ry + ph * 0.5, zMid, 0.28, ph, depth - 0.30, vol.trim, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.05, zMax - 0.16, w + 0.10, 0.09, 0.38, colCanteraLight, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.05, zMin + 0.16, w + 0.10, 0.09, 0.38, colCanteraLight, { groundY: ry });

        if (vol.pitched) {
          // Terracotta barrel-tile pitched wing roof
          mbD.addPitchedTileRoof(cx, ry + 0.10, zMid, w - 0.7, 1.35, depth - 4.0, colTerraBright, {
            ridgeAlong: "z",
            tilePitch: 0.95,
            maxCourses: 18,
            overhang: 0.22,
            groundY: ry,
          });
        } else {
          // Pyramidal amber skylight + tilted solar water heater + screened HVAC + tinaco
          mbS.addBox(cx, ry + 0.20, zMid, 2.6, 0.28, 3.0, colCanteraLight, { groundY: ry });
          poolGlass.get(300).addLathe(cx, ry + 0.34, zMid, [[1.55, 0], [0.92, 0.38], [0.02, 0.74]], 4, colAmber, {
            phase: Math.PI * 0.25,
            groundY: ry + 0.3,
          });
          // Solar water heater (dark bronze tilted frame + collector + horizontal stainless tank)
          mbM.addBox(cx - w * 0.24, ry + 0.36, zMid - 6.0, 2.2, 0.12, 1.5, colIron, { groundY: ry });
          mbM.addTube(
            [[cx - w * 0.24 - 0.95, ry + 0.72, zMid - 6.65], [cx - w * 0.24 + 0.95, ry + 0.72, zMid - 6.65]],
            0.24,
            12,
            colBronze,
            { groundY: ry + 0.5 }
          );
          // Screened HVAC unit
          mbM.addBox(cx + w * 0.22, ry + 0.48, zMid + 5.5, 1.75, 0.86, 1.25, colCreamRoof, { groundY: ry });
          mbM.addRing(cx + w * 0.22, ry + 0.92, zMid + 5.5, 0.22, 0.40, 0.05, 12, colIron, { groundY: ry + 0.9 });
          // Elevated tinaco water tank
          mbM.addBox(cx + w * 0.24, ry + 0.26, zMid - 5.2, 1.10, 0.42, 1.10, colIron, { groundY: ry });
          mbS.addLathe(
            cx + w * 0.24,
            ry + 0.47,
            zMid - 5.2,
            [[0.46, 0], [0.50, 0.42], [0.46, 0.82], [0.20, 1.12], [0.02, 1.18]],
            12,
            (i + seedOffset) % 2 === 0 ? colBasalt : colCanteraWarm,
            { groundY: ry + 0.45 }
          );
        }

        // Colonial crown cupola / espadaña pediment accent (maxY cleanly ~18.0m)
        if (vol.cupola) {
          mbS.addCylinder(cx, ry + 0.10, zMid + 8.5, 1.75, 1.68, 0.84, 12, colCanteraLight, { groundY: ry });
          mbD.addLathe(cx, ry + 0.94, zMid + 8.5, [[1.70, 0], [1.55, 0.34], [1.10, 0.68], [0.48, 0.88], [0.04, 1.00]], 14, colTerra, { groundY: ry + 0.94 });
        }
        if (vol.gable) {
          mbS.addBox(cx, ry + 1.08, zMax - 0.18, 4.6, 0.78, 0.34, colCanteraLight, { groundY: ry + 0.8 });
          mbS.addBox(cx, ry + 1.56, zMax - 0.18, 2.8, 0.28, 0.40, colTerra, { groundY: ry + 1.3 });
          mbS.addSphere(cx, ry + 1.80, zMax - 0.18, 0.16, 0.16, 0.16, 6, 8, colBronze, { groundY: ry + 1.6 });
        }
      }
    };

    buildBlockRoofs(northVolumes, -37.0, -10.0, 0);
    buildBlockRoofs(southVolumes, 10.0, 37.0, 1);

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (colonial lamps, bollards, benches, corner plaques)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIronBronze, "nueve_esquinas_lamps_bollards");
    const poolWood = createPrimPool(grp, matTerraWood, "nueve_esquinas_benches");
    const poolStone = createPrimPool(grp, matCantera, "nueve_esquinas_plaques");
    const poolGlow = createPrimPool(grp, matAmberOled, "nueve_esquinas_lantern_globes");

    const mbIr = poolIron.get(12000);
    const mbWd = poolWood.get(3000);
    const mbSt = poolStone.get(2000);
    const mbOl = poolGlow.get(4000);

    // 16 Colonial Wrought-Iron Curved-Arm Streetlamps along Central Plaza & N/S Streets
    const lampSpecs = [
      // South outer +Z street (clear of entrance_main X=0)
      [-23.0, 40.0, -1], [-14.0, 40.0, -1], [-5.5, 40.0, -1], [5.5, 40.0, -1], [14.0, 40.0, -1], [23.0, 40.0, -1],
      // Central Plaza edges (North & South sides)
      [-18.0, 6.6, -1], [-6.0, 6.6, -1], [6.0, 6.6, -1], [18.0, 6.6, -1],
      [-18.0, -6.6, 1], [-6.0, -6.6, 1], [6.0, -6.6, 1], [18.0, -6.6, 1],
      // North outer -Z street
      [-14.0, -40.0, 1], [14.0, -40.0, 1],
    ];
    for (const [lx, lz, armDirZ] of lampSpecs) {
      mbIr.addLathe(lx, 0.16, lz, [[0.21, 0], [0.18, 0.28], [0.11, 0.60], [0.08, 4.15], [0.06, 4.30]], 10, colIron, { groundY: 0.16 });
      mbIr.addTube(
        [[lx, 4.22, lz], [lx, 4.62, lz + armDirZ * 0.45], [lx, 4.48, lz + armDirZ * 0.90]],
        0.026,
        6,
        colBronze,
        { groundY: 4.1 }
      );
      mbOl.addLathe(
        lx,
        4.04,
        lz + armDirZ * 0.90,
        [[0.02, 0], [0.15, 0.12], [0.18, 0.28], [0.09, 0.40], [0.02, 0.44]],
        10,
        colAmber,
        { groundY: 4.0, aoStrength: 0.02 }
      );
      mbIr.addCylinder(lx, 4.46, lz + armDirZ * 0.90, 0.22, 0.05, 0.12, 8, colIron, { groundY: 4.3 });
    }

    // 20 Cast-Iron & Bronze Corner Bollards lining Plaza crosswalks & entrance corners
    const bollards = [
      [-26.8, 6.4], [-25.2, 6.4], [-2.8, 6.4], [2.8, 6.4], [25.2, 6.4], [26.8, 6.4],
      [-26.8, -6.4], [-25.2, -6.4], [-2.8, -6.4], [2.8, -6.4], [25.2, -6.4], [26.8, -6.4],
      [-3.6, 39.8], [-2.4, 39.8], [2.4, 39.8], [3.6, 39.8],
      [-27.5, 39.8], [27.5, 39.8], [-27.5, -39.8], [27.5, -39.8],
    ];
    for (const [bx, bz] of bollards) {
      mbIr.addLathe(bx, 0.16, bz, [[0.10, 0], [0.085, 0.66], [0.10, 0.78], [0.075, 0.88], [0.02, 0.92]], 8, colIron, { groundY: 0.16 });
      mbOl.addRing(bx, 0.74, bz, 0.086, 0.094, 0.04, 10, colAmber, { groundY: 0.7, aoStrength: 0.02 });
    }

    // 8 Colonial Parota & Wrought-Iron Plaza Benches facing central Plaza de las Nueve Esquinas
    for (const bx of [-16.0, -8.0, 8.0, 16.0]) {
      for (const bz of [-8.8, 8.8]) {
        mbWd.addBox(bx, 0.50, bz, 2.1, 0.07, 0.52, colParota, { groundY: 0.16 });
        mbWd.addBox(bx, 0.78, bz + (bz > 0 ? 0.22 : -0.22), 2.1, 0.36, 0.06, colTerraBright, { groundY: 0.5 });
        mbIr.addBox(bx - 0.86, 0.34, bz, 0.08, 0.36, 0.50, colIron, { groundY: 0.16 });
        mbIr.addBox(bx + 0.86, 0.34, bz, 0.08, 0.36, 0.50, colIron, { groundY: 0.16 });
      }
    }

    // 4 Historic Corner Street-Name Plaque Standards ("Plaza de las Nueve Esquinas" relief sign mounts facing the plaza)
    for (const [px, pz, outZ, yaw] of [[-26.2, 9.92, -1, Math.PI], [26.2, 9.92, -1, Math.PI], [-26.2, -9.92, 1, 0], [26.2, -9.92, 1, 0]]) {
      mbSt.addBox(px, 2.85, pz, 1.38, 0.58, 0.10, colCanteraLight, { yaw, groundY: 2.5 });
      mbIr.addBox(px, 2.85, pz + outZ * 0.05, 1.24, 0.44, 0.06, colIron, { yaw, groundY: 2.5 });
      mbOl.addBox(px, 2.85, pz + outZ * 0.08, 1.12, 0.30, 0.03, colAmber, { yaw, groundY: 2.5, aoStrength: 0.02 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Exact unique Root + Required Parts + entrance_main ordering
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootRequired.includes("entrance_main")
    ? [...nonRootRequired]
    : [...nonRootRequired, "entrance_main"];

  const orderedChildren = childNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${name}`);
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
      localZ: ENTRANCE_Z,
      widthM: 3.84,
      heightM: 4.22,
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
    yawDeg: entry.yawDeg ?? 0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC149();
