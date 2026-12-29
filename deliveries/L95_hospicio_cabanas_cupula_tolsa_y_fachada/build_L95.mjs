#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L95
 * Hospicio Cabanas Cupula Tolsa y Fachada (Guadalajara Centro / UNESCO)
 * Pure procedural MIT glTF 2.0 builder — zero external dependencies.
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
const SHARD_ID = "L95";
const BUILDER_NAME = "build_L95.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Cabanas";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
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
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function addPatch(pool, nu, nv, evalPos, evalCol, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const uvU = opts.uvScaleU ?? 1.0;
  const uvV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;
  const stride = nu + 1;

  const pts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      pts[iv * stride + iu] = evalPos(iu / nu, v);
    }
  }

  const ids = new Int32Array((nu + 1) * (nv + 1));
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
      let [nx, ny, nz] = norm3(
        ...cross3(
          pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2],
          pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]
        )
      );
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const h = Math.max(0, p[1] - groundY);
      const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 3.6));
      const ds = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const col = typeof evalCol === "function" ? evalCol(u, v, p) : evalCol;
      ids[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvU, v * uvV,
        shadeColor(col, clamp(gf * ds, 0.25, 1.06))
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    const vm = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const um = (iu + 0.5) / nu;
      if (skipCell && skipCell(um, vm)) continue;
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function addClassicalColumn(poolStone, poolTrim, cx, y0, cz, radius, height, opts = {}) {
  const groundY = opts.groundY ?? y0;
  const mbS = poolStone.get(900);
  const mbT = poolTrim.get(360);
  const baseH = Math.min(0.62, height * 0.10);
  const capH = Math.min(0.68, height * 0.11);
  const shaftH = Math.max(0.6, height - baseH - capH);

  // Square plinth + torus attic base
  mbT.addBox(cx, y0 + baseH * 0.30, cz, radius * 2.7, baseH * 0.60, radius * 2.7, opts.trimCol, { groundY });
  mbT.addLathe(
    cx,
    y0 + baseH * 0.58,
    cz,
    [
      [radius * 1.24, 0],
      [radius * 1.32, baseH * 0.14],
      [radius * 1.12, baseH * 0.28],
      [radius * 1.02, baseH * 0.42],
    ],
    14,
    opts.trimCol,
    { groundY }
  );

  // Fluted Tuscan-Doric shaft with subtle entasis
  mbS.addCylinder(cx, y0 + baseH, cz, radius, radius * 0.87, shaftH, 24, opts.col, {
    flutes: opts.flutes ?? 12,
    fluteDepth: 0.065,
    entasis: radius * 0.045,
    rings: 3,
    capTop: false,
    capBottom: false,
    groundY,
  });

  // Necking ring, echinus & square abacus
  const capY = y0 + baseH + shaftH;
  mbT.addLathe(
    cx,
    capY,
    cz,
    [
      [radius * 0.86, 0],
      [radius * 0.94, capH * 0.16],
      [radius * 0.88, capH * 0.26],
      [radius * 1.18, capH * 0.58],
      [radius * 1.24, capH * 0.68],
    ],
    14,
    opts.trimCol,
    { groundY }
  );
  mbT.addBox(cx, capY + capH * 0.84, cz, radius * 2.65, capH * 0.32, radius * 2.65, opts.trimCol, { groundY });
}

function addBalustradeRun(pool, x0, z0, x1, z1, y0, height, col, trimCol, opts = {}) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.4) return;
  const yaw = Math.atan2(dx, dz) + Math.PI * 0.5;
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  const mb = pool.get(Math.max(400, Math.round(len * 260)));

  mb.addBox(mx, y0 + 0.09, mz, len, 0.18, 0.34, trimCol, { yaw, groundY: y0 });
  mb.addBox(mx, y0 + height - 0.09, mz, len + 0.06, 0.18, 0.38, trimCol, { yaw, groundY: y0 });

  const spacing = opts.spacing ?? 0.56;
  const nBal = Math.max(1, Math.floor((len - 0.3) / spacing));
  const step = len / (nBal + 1);
  const bH = Math.max(0.28, height - 0.36);
  for (let i = 1; i <= nBal; i++) {
    const t = (i * step) / len;
    const bx = x0 + dx * t;
    const bz = z0 + dz * t;
    mb.addLathe(
      bx,
      y0 + 0.18,
      bz,
      [
        [0.09, 0],
        [0.09, bH * 0.14],
        [0.055, bH * 0.30],
        [0.105, bH * 0.56],
        [0.052, bH * 0.80],
        [0.085, bH],
      ],
      6,
      col,
      { groundY: y0 }
    );
  }
}

function addStoneUrn(pool, cx, y0, cz, scale, col, groundY = y0) {
  const mb = pool.get(320);
  const s = scale;
  mb.addBox(cx, y0 + 0.14 * s, cz, 0.62 * s, 0.28 * s, 0.62 * s, shadeColor(col, 0.94), { groundY });
  mb.addLathe(
    cx,
    y0 + 0.28 * s,
    cz,
    [
      [0.24 * s, 0],
      [0.14 * s, 0.16 * s],
      [0.20 * s, 0.32 * s],
      [0.34 * s, 0.62 * s],
      [0.29 * s, 0.86 * s],
      [0.18 * s, 1.00 * s],
      [0.24 * s, 1.12 * s],
      [0.12 * s, 1.32 * s],
      [0.0, 1.50 * s],
    ],
    10,
    col,
    { groundY }
  );
}

function buildL95() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L95_Hospicio_Cabanas_Cupula_Tolsa");

  // Warm Zero-Blue OLED Heritage Palette from WORK_QUEUE.json
  const colStucco = hexToLinear("#DFC5A2");
  const colStuccoShade = hexToLinear("#D1B38A");
  const colCantera = hexToLinear("#C9A173");
  const colCanteraLight = hexToLinear("#E8D3B5");
  const colTerra = hexToLinear("#8E4B32");
  const colTerraBright = hexToLinear("#A85B3C");
  const colRecinto = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2C2926");
  const colConcrete = hexToLinear("#BDB1A0");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7B57");
  const colCitrus = hexToLinear("#D9822B");
  const colBronze = hexToLinear("#8A6238");
  const colIron = hexToLinear("#262320");
  const colParota = hexToLinear("#5F3B24");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // PBR Materials (Zero-Blue glass & warm OLED emissives)
  const matStucco = scene.addMaterial("Cal_Ocre_Hospicio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Tolsa", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matTerra = scene.addMaterial("Teja_Terracota_Cabanas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matRecinto = scene.addMaterial("Recinto_Basalto_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.84,
  });
  const matMetal = scene.addMaterial("Bronce_Herreria_Cabanas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Capilla", {
    baseColorFactor: [0.44, 0.33, 0.21, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Naranjos_Patio_Cabanas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Luminaria_Ambar_Cabanas", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.12],
    doubleSided: true,
  });

  // Coordinate System: X in [-36, +36] (72m), Z in [-29, +29] (58m), Y in [0, 34.0m]
  // Front (+Z) facade wall at Z = +18.0 facing Calle Cabanas (streetFrontAzimuthDeg = 90)
  // Hexastyle portico spans Z = +18.0..+22.4; podium top Y = 0.52m; steps Z = +22.4..+23.8
  // Curb & 0.16m banqueta edge at Z = +24.8; street apron Z = +24.8..+29.0
  // Hollow entrance_main: X in [-2.6, +2.6] (5.2m), Y in [0.52, 5.92] (5.4m), Z: +18.0 -> +10.0 (8.0m deep)
  // Central Chapel nave X: [-6.6, +6.6], Z: [-19.5, +10.0]; crossing centered at (0, -2.8)
  // Twin flanking courtyards (West & East Patios): X: [-20.5, -6.6] & [+6.6, +20.5], Z: [-12.8, +10.0]

  const podiumY = 0.52;
  const facadeZ = 18.0;
  const rearZ = -20.8;
  const wingH = 9.2; // wall top at Y = 0.52 + 9.2 = 9.72m
  const wingTopY = podiumY + wingH;
  const naveTopY = 12.6;
  const crossZ = -2.8;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (Y = 0.000m base, 0.16m banquetas, ADA ramps, podium & patios)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matRecinto, "cabanas_street_apron");
    const poolPlaza = createPrimPool(grp, matCantera, "cabanas_esplanade_paving");
    const poolTrim = createPrimPool(grp, matStucco, "cabanas_plinth_steps");
    const poolTact = createPrimPool(grp, matAmberGlow, "cabanas_ada_tactile");
    const poolIron = createPrimPool(grp, matMetal, "cabanas_drain_grates");

    // Strict Y = 0.0000m street/base plate (72m x 58m)
    poolRoad.get(64).addBox(0, 0.008, 0, 72.0, 0.016, 58.0, colAsphalt, { groundY: 0.0 });

    // Raised 0.16m perimeter banqueta / plaza apron (X: -33.2..+33.2, Z: -26.4..+24.8)
    poolPlaza.get(64).addBox(0, 0.08, -0.8, 66.4, 0.16, 51.2, colConcrete, { groundY: 0.0 });

    // Sculpted cantera paving carpet along front Calle Cabanas esplanade
    addPatch(
      poolPlaza,
      44,
      10,
      (u, v) => [-32.8 + u * 65.6, 0.163, 18.2 + v * 6.3],
      (u, v) => ((Math.floor(u * 22) + Math.floor(v * 4)) % 2 === 0 ? colCanteraLight : colConcrete),
      { groundY: 0.0, uvScaleU: 22, uvScaleV: 4 }
    );

    // Beveled outer recinto curb border around banqueta island
    const mbCb = poolRoad.get(400);
    mbCb.addBox(0, 0.084, 24.75, 66.6, 0.164, 0.24, colRecinto, { groundY: 0.0 });
    mbCb.addBox(0, 0.084, -26.35, 66.6, 0.164, 0.24, colRecinto, { groundY: 0.0 });
    mbCb.addBox(-33.15, 0.084, -0.8, 0.24, 0.164, 51.2, colRecinto, { groundY: 0.0 });
    mbCb.addBox(33.15, 0.084, -0.8, 0.24, 0.164, 51.2, colRecinto, { groundY: 0.0 });

    // Calle Cabanas pedestrian crosswalk zebra bars (+Z: 25.4..28.4)
    const mbMk = poolTrim.get(800);
    for (const cx of [-26.0, 0.0, 26.0]) {
      for (let k = 0; k < 5; k++) {
        mbMk.addBox(cx + (k - 2) * 0.9, 0.022, 26.9, 0.44, 0.012, 2.7, colCanteraLight, { groundY: 0.0 });
      }
    }

    // 4 Corner ADA yellow tactile wheelchair ramps + curb cut flares
    const mbTc = poolTact.get(2400);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rx = sx * 31.4;
        const rz = sz > 0 ? 23.8 : -25.4;
        mbTc.addBox(rx, 0.115, rz, 1.8, 0.09, 1.2, colAmber, { groundY: 0.0, aoStrength: 0.05 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbTc.addCylinder(rx + ix * 0.30, 0.158, rz + iz * 0.30, 0.036, 0.024, 0.018, 6, colOrange, {
              groundY: 0.14,
              capBottom: false,
            });
          }
        }
      }
    }

    // Recessed side service driveway aprons & trench drain grates (-X / +X at Z = -10.5)
    for (const sx of [-1, 1]) {
      poolRoad.get(100).addBox(sx * 32.8, 0.08, -10.5, 1.1, 0.14, 3.8, colRecinto, { groundY: 0.0 });
      for (let k = -3; k <= 3; k++) {
        poolIron.get(180).addBox(sx * 32.0, 0.165, -10.5 + k * 0.48, 0.24, 0.018, 0.34, colIron, { groundY: 0.15 });
      }
    }

    // Main Hospicio elevated stone podium (Y: 0.16 -> 0.52m) covering wings & portico terrace
    poolRoad.get(256).addBox(0, 0.34, -1.4, 57.6, 0.36, 39.2, colRecinto, { groundY: 0.16 });
    poolPlaza.get(128).addBox(0, 0.515, -1.4, 57.2, 0.03, 38.8, colCanteraLight, { groundY: 0.48 });

    // Front portico projecting podium deck (X: -11.4..+11.4, Z: +18.2..+22.4)
    poolRoad.get(128).addBox(0, 0.34, 20.3, 22.8, 0.36, 4.2, colRecinto, { groundY: 0.16 });
    poolPlaza.get(64).addBox(0, 0.515, 20.3, 22.6, 0.03, 4.1, colCanteraLight, { groundY: 0.48 });

    // 3 Broad Monumental Atrium Steps descending from Z = 22.4 to Z = 23.9 (width 20.4m)
    for (let s = 0; s < 3; s++) {
      const sh = 0.36 - s * 0.12;
      const sz = 22.65 + s * 0.50;
      poolPlaza.get(64).addBox(0, 0.16 + sh * 0.5, sz, 20.4, sh, 0.52, s % 2 === 0 ? colCanteraLight : colCantera, {
        groundY: 0.16,
      });
    }
    // Flanking cheek walls and gentle outer ramp aprons on portico steps
    for (const sx of [-1, 1]) {
      poolTrim.get(64).addBox(sx * 10.75, 0.48, 22.9, 1.0, 0.64, 1.85, colCantera, { groundY: 0.16 });
      poolTrim.get(64).addBox(sx * 10.75, 0.84, 22.9, 1.16, 0.10, 2.00, colCanteraLight, { groundY: 0.72 });
      poolPlaza.get(64).addFlatQuad(
        [sx * 11.4, 0.52, 22.2],
        [sx * 13.8, 0.52, 22.2],
        [sx * 13.8, 0.16, 24.1],
        [sx * 11.4, 0.16, 24.1],
        colConcrete,
        { groundY: 0.16 }
      );
    }

    // Twin symmetrical courtyard stone paving & central octagonal cantera fountains
    for (const sx of [-1, 1]) {
      const px = sx * 13.6;
      const pz = -1.4;
      addPatch(
        poolPlaza,
        14,
        18,
        (u, v) => [px - 6.6 + u * 13.2, podiumY + 0.015, pz - 11.0 + v * 22.0],
        (u, v) => {
          const border = u < 0.08 || u > 0.92 || v < 0.06 || v > 0.94;
          if (border) return colRecinto;
          return (Math.floor(u * 10) + Math.floor(v * 14)) % 2 === 0 ? colCanteraLight : colStucco;
        },
        { groundY: podiumY, uvScaleU: 8, uvScaleV: 12 }
      );
      // Courtyard octagonal fountain basin (warm terracotta-bronze reflecting pool, zero blue!)
      const mbFn = poolPlaza.get(420);
      mbFn.addRing(px, podiumY + 0.01, pz + 4.8, 1.45, 1.92, 0.58, 8, colCantera, { groundY: podiumY });
      mbFn.addCylinder(px, podiumY + 0.02, pz + 4.8, 1.44, 1.44, 0.34, 8, colJade, { groundY: podiumY });
      mbFn.addLathe(
        px,
        podiumY + 0.36,
        pz + 4.8,
        [[0.40, 0], [0.22, 0.32], [0.68, 0.62], [0.76, 0.80], [0.18, 0.82], [0.12, 1.32], [0.0, 1.48]],
        10,
        colCanteraLight,
        { groundY: podiumY + 0.36 }
      );
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (Hollow 8.0m-deep Vaulted Vestibule Portal at localX = 0, localZ = +18.0)
  //    Opening: X in [-2.6, +2.6] (5.2m), Y in [0.52, 5.92] (5.4m), depth 8.0m (Z: 18.0 -> 10.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "cabanas_portal_stone");
    const poolWall = createPrimPool(grp, matStucco, "cabanas_vestibule_walls");
    const poolWood = createPrimPool(grp, matTerra, "cabanas_portal_doors");
    const poolMetal = createPrimPool(grp, matMetal, "cabanas_portal_bronze");
    const poolGlow = createPrimPool(grp, matAmberGlow, "cabanas_vestibule_sconces");

    const mbS = poolStone.get(2000);
    const mbW = poolWall.get(2000);
    const mbD = poolWood.get(1200);
    const mbM = poolMetal.get(1200);
    const mbG = poolGlow.get(1200);

    // Sculpted cantera jambs framing open 5.2m aperture (strictly outside X in [-2.55, +2.55])
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 2.86, podiumY + 2.80, facadeZ - 0.12, 0.56, 5.60, 1.15, colCantera, { groundY: podiumY });
      mbS.addBox(sx * 2.74, podiumY + 0.24, facadeZ + 0.12, 0.72, 0.48, 1.38, colRecinto, { groundY: podiumY });
      // Swung-open carved parota double doors parked flush against inner vestibule jambs
      mbD.addBox(sx * 2.48, podiumY + 2.38, facadeZ - 1.32, 0.12, 4.65, 2.36, colParota, { groundY: podiumY });
      for (let p = 0; p < 3; p++) {
        mbM.addBox(sx * 2.40, podiumY + 1.05 + p * 1.45, facadeZ - 1.32, 0.04, 1.05, 1.80, colBronze, { groundY: podiumY });
      }
      mbM.addCylinder(sx * 2.36, podiumY + 1.15, facadeZ - 2.15, 0.032, 0.032, 0.85, 8, colBronze, { groundY: podiumY });
    }

    // Carved semicircular fanlight lintel strictly above Y = 5.92m
    mbS.addBox(0, 6.18, facadeZ + 0.12, 6.72, 0.52, 1.42, colCanteraLight, { groundY: 5.9 });
    mbS.addBox(0, 6.58, facadeZ + 0.30, 7.12, 0.26, 1.66, colCantera, { groundY: 6.4 });
    // Recessed warm backlit brass plaque above portal
    mbM.addBox(0, 6.62, facadeZ + 1.16, 4.40, 0.56, 0.10, colIron, { groundY: 6.2 });
    mbG.addBox(0, 6.62, facadeZ + 1.22, 4.05, 0.34, 0.03, colAmber, { groundY: 6.2, aoStrength: 0.02 });

    // Hollow Vestibule floor (X: -5.4..+5.4, Z: +10.0..+18.0, 8.0m deep!)
    addPatch(
      poolStone,
      16,
      12,
      (u, v) => [-5.4 + u * 10.8, podiumY + 0.018, 18.0 - v * 8.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 8)) % 2 === 0 ? colCanteraLight : colTerra),
      { groundY: podiumY, uvScaleU: 6, uvScaleV: 4 }
    );

    // Vestibule side walls & rear arched partition wall with Chapel door
    mbW.addBox(-5.4, podiumY + 3.45, 14.0, 0.42, 6.90, 8.0, colStuccoShade, { groundY: podiumY });
    mbW.addBox(5.4, podiumY + 3.45, 14.0, 0.42, 6.90, 8.0, colStuccoShade, { groundY: podiumY });
    mbW.addBox(0, podiumY + 3.45, 10.05, 10.8, 6.90, 0.42, colStucco, { groundY: podiumY });
    // Inner carved Chapel entrance portal framed on rear vestibule wall at Z = 10.30
    mbS.addArch(0, podiumY, 10.36, 4.2, 5.2, 0.38, 0.48, 12, colCantera, { keystone: true, groundY: podiumY });
    mbD.addBox(0, podiumY + 2.0, 10.22, 3.2, 3.9, 0.14, colParota, { groundY: podiumY });

    // Vaulted coffered vestibule ceiling (Y = 6.95..7.55m)
    addPatch(
      poolWall,
      14,
      12,
      (u, v) => {
        const ang = u * Math.PI;
        return [-Math.cos(ang) * 5.4, podiumY + 5.8 + Math.sin(ang) * 1.65, 10.0 + v * 8.0];
      },
      colCanteraLight,
      { groundY: 5.5, flip: true, uvScaleU: 6, uvScaleV: 4 }
    );
    // Transverse ceiling vault ribs
    for (const rz of [11.6, 14.0, 16.4]) {
      mbS.addBox(0, podiumY + 6.95, rz, 10.6, 0.24, 0.34, colCantera, { groundY: 6.5 });
    }

    // Interior pilasters, stone benches, visitor podium & warm amber OLED sconces/chandeliers
    for (const sx of [-1, 1]) {
      for (const pz of [11.8, 14.0, 16.2]) {
        mbS.addBox(sx * 5.12, podiumY + 2.9, pz, 0.26, 5.8, 0.46, colCantera, { groundY: podiumY });
      }
      mbS.addBox(sx * 4.35, podiumY + 0.34, 14.0, 0.72, 0.46, 3.0, colCanteraLight, { groundY: podiumY });
      mbG.addSphere(sx * 4.92, podiumY + 3.4, 14.0, 0.18, 0.24, 0.18, 6, 8, colAmber, { groundY: 3.0, aoStrength: 0.02 });
    }
    // Hanging bronze halo chandeliers inside vestibule
    for (const cz of [12.4, 15.6]) {
      mbM.addCylinder(0, podiumY + 5.0, cz, 0.028, 0.028, 2.2, 6, colBronze, { groundY: 5.0 });
      mbG.addRing(0, podiumY + 4.92, cz, 0.72, 0.84, 0.08, 18, colAmber, { groundY: 5.0, aoStrength: 0.02 });
      mbM.addRing(0, podiumY + 4.86, cz, 0.68, 0.88, 0.06, 18, colBronze, { groundY: 5.0 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume (Wings, Corner Pavilions, Cruciform Chapel Nave & Transepts)
  //    Front wall STRICTLY split around entrance_main (X in [-2.6, +2.6], Y <= 5.92)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matStucco, "cabanas_neoclassical_walls");
    const poolBase = createPrimPool(grp, matRecinto, "cabanas_rusticated_base");
    const poolStone = createPrimPool(grp, matCantera, "cabanas_chapel_stone");

    const mbW = poolWall.get(2000);
    const mbB = poolBase.get(800);
    const mbS = poolStone.get(1600);

    // Front (+Z) facade wings SPLIT left / right / upper transom (ZERO wall blocking portal!)
    const frontSplitLeftW = 28.5 - 2.6; // 25.9m
    mbW.addBox(-2.6 - frontSplitLeftW * 0.5, podiumY + wingH * 0.5, 14.0, frontSplitLeftW, wingH, 8.0, colStucco, { groundY: podiumY });
    mbW.addBox(2.6 + frontSplitLeftW * 0.5, podiumY + wingH * 0.5, 14.0, frontSplitLeftW, wingH, 8.0, colStucco, { groundY: podiumY });
    // Upper transom wall strictly above portal height Y = 5.92m
    mbW.addBox(0, (5.92 + wingTopY) * 0.5, 17.55, 5.24, wingTopY - 5.92, 0.90, colStucco, { groundY: 5.9 });
    // Rear-wing top block over vestibule ceiling (Z: 10.0..17.1, Y: 7.7..9.72)
    mbW.addBox(0, (7.70 + wingTopY) * 0.5, 13.55, 5.24, wingTopY - 7.70, 7.10, colStuccoShade, { groundY: 7.7 });

    // Basalt plinth band on split front facade (left & right only!)
    mbB.addBox(-2.6 - frontSplitLeftW * 0.5, podiumY + 0.65, 18.04, frontSplitLeftW, 1.30, 0.16, colRecinto, { groundY: podiumY });
    mbB.addBox(2.6 + frontSplitLeftW * 0.5, podiumY + 0.65, 18.04, frontSplitLeftW, 1.30, 0.16, colRecinto, { groundY: podiumY });

    // Rear (-Z) wing range (Z: -20.8..-12.8)
    mbW.addBox(0, podiumY + wingH * 0.5, -16.8, 57.0, wingH, 8.0, colStucco, { groundY: podiumY });
    mbB.addBox(0, podiumY + 0.65, -20.84, 57.0, 1.30, 0.16, colRecinto, { groundY: podiumY });

    // West (-X) and East (+X) side gallery wings (Z: -12.8..+10.0)
    for (const sx of [-1, 1]) {
      mbW.addBox(sx * 24.5, podiumY + wingH * 0.5, -1.4, 8.0, wingH, 22.8, colStuccoShade, { groundY: podiumY });
      mbB.addBox(sx * 28.54, podiumY + 0.65, -1.4, 0.16, 1.30, 22.8, colRecinto, { groundY: podiumY });
    }

    // 4 Corner projecting Torreones (pavilions rising to Y = 10.6m)
    const cornerH = 10.1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 24.5;
        const cz = sz > 0 ? 14.0 : -16.8;
        mbW.addBox(cx, podiumY + cornerH * 0.5, cz, 8.9, cornerH, 8.9, colStucco, { groundY: podiumY });
        mbB.addBox(cx, podiumY + 0.72, cz, 9.05, 1.44, 9.05, colRecinto, { groundY: podiumY });
      }
    }

    // Central Cruciform Chapel (Capilla Mayor) separating the twin flanking patios
    // Nave runs X: [-6.6, +6.6], Z: [-16.0, +10.2]
    mbW.addBox(0, podiumY + (naveTopY - podiumY) * 0.5, -2.9, 13.2, naveTopY - podiumY, 26.2, colStucco, { groundY: podiumY });
    // Transepts run X: [-14.2, +14.2], Z: [-8.3, +2.7]
    mbW.addBox(0, podiumY + (naveTopY - podiumY) * 0.5, crossZ, 28.4, naveTopY - podiumY, 11.0, colStuccoShade, { groundY: podiumY });
    // Crossing stone masonry piers rising to square drum podium (Y = 12.6..15.8m)
    mbS.addBox(0, 14.2, crossZ, 13.4, 3.2, 13.4, colStucco, { groundY: 12.2 });
    mbS.addBox(0, 12.75, crossZ, 14.0, 0.45, 14.0, colCantera, { groundY: 12.4 });
    // Curved rear Chapel apse projection on -Z courtyard edge
    mbW.addCylinder(0, podiumY, -16.2, 4.8, 4.8, 10.6, 16, colStuccoShade, { groundY: podiumY, capBottom: false });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Hexastyle Portico, Pediment, Pilasters & Courtyard Portales)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "cabanas_portico_colonade");
    const poolStucco = createPrimPool(grp, matStucco, "cabanas_pediment_spandrels");
    const poolMetal = createPrimPool(grp, matMetal, "cabanas_pediment_emblem");

    // --- Hero Hexastyle Tuscan-Doric Portico on +Z (6 fluted columns across X = -8.75..+8.75 at Z = +21.6) ---
    const colXs = [-9.1, -6.2, -3.45, 3.45, 6.2, 9.1];
    for (const cx of colXs) {
      addClassicalColumn(poolStone, poolStucco, cx, podiumY, 21.6, 0.56, 7.6, {
        flutes: 12,
        col: colCanteraLight,
        trimCol: colCantera,
        groundY: podiumY,
      });
    }
    // Engaged wall pilasters aligning with portico outer axes at Z = +18.18
    for (const cx of [-9.1, -6.2, 6.2, 9.1]) {
      poolStone.get(200).addBox(cx, podiumY + 4.1, facadeZ + 0.14, 0.86, 8.2, 0.34, colCantera, { groundY: podiumY });
    }

    // Portico Entablature (architrave + triglyph frieze + bold projecting cornice)
    const entY = podiumY + 7.6;
    const mbS = poolStone.get(2600);
    mbS.addBox(0, entY + 0.30, 19.95, 20.4, 0.60, 4.4, colCanteraLight, { groundY: entY });
    mbS.addBox(0, entY + 0.90, 19.95, 20.6, 0.62, 4.5, colStucco, { groundY: entY });
    // Sculpted triglyph blocks across frieze
    for (let tx = -9.6; tx <= 9.61; tx += 1.2) {
      mbS.addBox(tx, entY + 0.90, 22.24, 0.42, 0.54, 0.16, colCantera, { groundY: entY });
      mbS.addBox(tx, entY + 1.22, 22.28, 0.48, 0.08, 0.22, colCanteraLight, { groundY: entY });
    }
    // Monumental projecting triangular pediment atop portico (peak Y = ~12.8m)
    const pedY = entY + 1.22;
    const pedPeak = 3.55;
    mbS.addGabledRoof(0, pedY, 19.95, 20.8, pedPeak, 4.5, colCanteraLight, {
      ridgeAlong: "z",
      overhang: 0.48,
      thickness: 0.34,
      gableRgba: colStucco,
      groundY: pedY,
    });
    // Vertical bronze civic seal medallion & stone ring inside pediment tympanum
    const mbMed = poolMetal.get(320);
    const mbRim = poolStone.get(320);
    const medCy = pedY + 1.48;
    const medZ = 22.26;
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * TAU;
      const a1 = ((k + 1) / 16) * TAU;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      mbMed.addFlatQuad(
        [0, medCy, medZ + 0.06],
        [c0 * 0.78, medCy + s0 * 0.78, medZ + 0.06],
        [c1 * 0.78, medCy + s1 * 0.78, medZ + 0.06],
        [c1 * 0.78, medCy + s1 * 0.78, medZ + 0.06],
        colBronze,
        { groundY: pedY }
      );
      mbRim.addFlatQuad(
        [c0 * 0.78, medCy + s0 * 0.78, medZ + 0.09],
        [c0 * 0.96, medCy + s0 * 0.96, medZ + 0.09],
        [c1 * 0.96, medCy + s1 * 0.96, medZ + 0.09],
        [c1 * 0.78, medCy + s1 * 0.78, medZ + 0.09],
        colCantera,
        { groundY: pedY }
      );
      mbRim.addFlatQuad(
        [c0 * 0.96, medCy + s0 * 0.96, medZ + 0.09],
        [c0 * 0.96, medCy + s0 * 0.96, medZ - 0.06],
        [c1 * 0.96, medCy + s1 * 0.96, medZ - 0.06],
        [c1 * 0.96, medCy + s1 * 0.96, medZ + 0.09],
        colCanteraLight,
        { groundY: pedY }
      );
    }

    // Flanking Facade Pilasters & Blind Arch Articulation on +Z, -Z, -X, +X
    const wingFrontXs = [-20.0, -16.8, -13.6, -10.4, 10.4, 13.6, 16.8, 20.0];
    for (const wx of wingFrontXs) {
      mbS.addBox(wx, podiumY + wingH * 0.5, facadeZ + 0.12, 0.58, wingH, 0.28, colCantera, { groundY: podiumY });
      mbS.addBox(wx, podiumY + 0.36, facadeZ + 0.18, 0.76, 0.72, 0.38, colCanteraLight, { groundY: podiumY });
      mbS.addBox(wx, podiumY + wingH - 0.38, facadeZ + 0.18, 0.76, 0.52, 0.38, colCanteraLight, { groundY: wingTopY - 1 });
    }
    // Rear (-Z) full pilaster rhythm
    for (let rx = -20.0; rx <= 20.01; rx += 3.6) {
      mbS.addBox(rx, podiumY + wingH * 0.5, rearZ - 0.12, 0.58, wingH, 0.28, colCantera, { groundY: podiumY });
    }
    // Side (-X and +X) facade pilasters
    for (const sx of [-1, 1]) {
      for (let rz = -12.0; rz <= 9.6; rz += 3.6) {
        mbS.addBox(sx * 28.62, podiumY + wingH * 0.5, rz, 0.28, wingH, 0.58, colCantera, { groundY: podiumY });
      }
    }

    // Corner Torreon paired corner pilasters & pediment caps
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 24.5;
        const cz = sz > 0 ? 14.0 : -16.8;
        for (const ox of [-3.9, 3.9]) {
          mbS.addBox(cx + ox, podiumY + 5.05, cz + sz * 4.52, 0.72, 10.1, 0.32, colCantera, { groundY: podiumY });
        }
        for (const oz of [-3.9, 3.9]) {
          mbS.addBox(cx + sx * 4.52, podiumY + 5.05, cz + oz, 0.32, 10.1, 0.72, colCantera, { groundY: podiumY });
        }
      }
    }

    // Twin Flanking Courtyard Portales (authentic colonial arcades via addArcadeRow!)
    for (const sx of [-1, 1]) {
      const mbArc = poolStone.get(5200);
      // Long N-S courtyard arcade facing Chapel (along X = sx * 20.0)
      mbArc.addArcadeRow(sx * 19.8, podiumY, -1.4, 6, 3.6, 5.4, 0.72, 0.52, colCanteraLight, {
        yaw: sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
        segs: 10,
        keystone: true,
        groundY: podiumY,
      });
      // North/South short courtyard arcades framing each patio
      mbArc.addArcadeRow(sx * 13.6, podiumY, 9.3, 3, 3.8, 5.4, 0.68, 0.50, colCanteraLight, {
        yaw: Math.PI,
        segs: 10,
        keystone: true,
        groundY: podiumY,
      });
      mbArc.addArcadeRow(sx * 13.6, podiumY, -12.1, 3, 3.8, 5.4, 0.68, 0.50, colCanteraLight, {
        yaw: 0,
        segs: 10,
        keystone: true,
        groundY: podiumY,
      });
    }

    // Chapel transept facade pilasters
    for (const sx of [-1, 1]) {
      for (const tz of [-6.8, -4.1, -1.5, 1.2]) {
        mbS.addBox(sx * 14.32, podiumY + 6.0, tz, 0.30, 12.0, 0.62, colCantera, { groundY: podiumY });
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Arched windows, mullions, clerestory drum & amber interior glow)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolFrame = createPrimPool(grp, matCantera, "cabanas_window_frames");
    const poolGlass = createPrimPool(grp, matGlass, "cabanas_window_glass");
    const poolMetal = createPrimPool(grp, matMetal, "cabanas_window_grilles");
    const poolGlow = createPrimPool(grp, matAmberGlow, "cabanas_window_amber_glow");

    const addTallWindow = (wx, wy, wz, nx, nz, w, h, arched = true) => {
      const yaw = Math.atan2(nx, nz);
      const mbF = poolFrame.get(240);
      const mbG = poolGlass.get(80);
      const mbM = poolMetal.get(220);

      // Molded sill & side jambs
      mbF.addBox(wx + nx * 0.14, wy - h * 0.5 - 0.10, wz + nz * 0.14, w + 0.52, 0.20, 0.36, colCanteraLight, { yaw, groundY: podiumY });
      mbF.addBox(wx + nx * 0.08 - nz * (w * 0.5 + 0.12), wy, wz + nz * 0.08 + nx * (w * 0.5 + 0.12), 0.24, h, 0.26, colCantera, { yaw, groundY: podiumY });
      mbF.addBox(wx + nx * 0.08 + nz * (w * 0.5 + 0.12), wy, wz + nz * 0.08 - nx * (w * 0.5 + 0.12), 0.24, h, 0.26, colCantera, { yaw, groundY: podiumY });

      if (arched) {
        mbF.addArch(wx + nx * 0.10, wy + h * 0.5 - w * 0.5, wz + nz * 0.10, w + 0.44, w * 0.52 + 0.24, 0.28, 0.24, 8, colCantera, {
          yaw,
          spandrel: false,
          keystone: true,
          groundY: wy,
        });
      } else {
        mbF.addBox(wx + nx * 0.14, wy + h * 0.5 + 0.14, wz + nz * 0.14, w + 0.56, 0.28, 0.36, colCanteraLight, { yaw, groundY: wy });
      }

      // Recessed bronze-amber glazing pane + iron muntin bars
      mbG.addBox(wx + nx * 0.03, wy, wz + nz * 0.03, w, h, 0.06, colAmber, { yaw, groundY: wy });
      mbM.addBox(wx + nx * 0.07, wy, wz + nz * 0.07, 0.06, h, 0.06, colIron, { yaw, groundY: wy });
      for (let m = -1; m <= 1; m++) {
        mbM.addBox(wx + nx * 0.07, wy + m * (h * 0.28), wz + nz * 0.07, w, 0.05, 0.06, colIron, { yaw, groundY: wy });
      }
      // Wrought-iron reja bars on lower windows
      if (wy < 6.0) {
        for (const rOff of [-0.45, -0.15, 0.15, 0.45]) {
          mbM.addBox(
            wx + nx * 0.20 + nz * rOff,
            wy - 0.12,
            wz + nz * 0.20 - nx * rOff,
            0.035,
            h * 0.85,
            0.035,
            colIron,
            { yaw, groundY: wy }
          );
        }
      }
    };

    // Front (+Z) wing tall arched neoclassical windows
    for (const wx of [-18.4, -15.2, -12.0, 12.0, 15.2, 18.4]) {
      addTallWindow(wx, podiumY + 4.3, facadeZ, 0, 1, 1.85, 4.4, true);
    }
    // Portico flanking tall doors/windows inside portico shadow
    for (const wx of [-6.9, 6.9]) {
      addTallWindow(wx, podiumY + 4.0, facadeZ, 0, 1, 1.75, 4.6, true);
    }
    // Rear (-Z) windows
    for (const wx of [-18.2, -14.6, -11.0, -7.4, 7.4, 11.0, 14.6, 18.2]) {
      addTallWindow(wx, podiumY + 4.3, rearZ, 0, -1, 1.75, 4.2, true);
    }
    // Side (-X and +X) windows
    for (const sx of [-1, 1]) {
      for (const rz of [-10.2, -6.6, -3.0, 0.6, 4.2, 7.8]) {
        addTallWindow(sx * 28.5, podiumY + 4.3, rz, sx, 0, 1.70, 4.2, true);
      }
      // Corner torreon upper & lower windows
      for (const sz of [-1, 1]) {
        const cx = sx * 24.5;
        const cz = sz > 0 ? 18.45 : -21.25;
        addTallWindow(cx, podiumY + 3.6, cz, 0, sz, 1.80, 3.2, false);
        addTallWindow(cx, podiumY + 7.4, cz, 0, sz, 1.65, 2.2, true);
        addTallWindow(sx * 28.95, podiumY + 3.6, sz > 0 ? 14.0 : -16.8, sx, 0, 1.80, 3.2, false);
        addTallWindow(sx * 28.95, podiumY + 7.4, sz > 0 ? 14.0 : -16.8, sx, 0, 1.65, 2.2, true);
      }
      // Transept high rose/clerestory thermal windows
      addTallWindow(sx * 14.2, 9.2, crossZ, sx, 0, 3.6, 3.2, true);
    }

    // Chapel nave high clerestory windows along West/East patio flanks
    for (const sx of [-1, 1]) {
      for (const nz of [-12.0, 5.4]) {
        addTallWindow(sx * 6.6, 9.6, nz, sx, 0, 2.0, 2.8, true);
      }
    }

    // 8 Tall arched clerestory windows encircling the Cupula Tolsa peristyle drum (glowing warm amber!)
    const mbGl = poolGlow.get(1200);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const wx = Math.cos(a) * 4.55;
      const wz = crossZ + Math.sin(a) * 4.55;
      const yaw = Math.atan2(Math.cos(a), Math.sin(a));
      mbGl.addBox(wx, 19.8, wz, 1.48, 3.85, 0.14, colAmber, { yaw, groundY: 17.5, aoStrength: 0.04 });
      poolFrame.get(200).addArch(wx + Math.cos(a) * 0.08, 17.9, wz + Math.sin(a) * 0.08, 1.76, 4.10, 0.24, 0.22, 8, colCanteraLight, {
        yaw,
        spandrel: false,
        groundY: 17.5,
      });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Entablatures, Roofline Balustrades, Corner Urns, Warm Wash Strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matCantera, "cabanas_cornices_balustrades");
    const poolUrns = createPrimPool(grp, matStucco, "cabanas_rooftop_urns");
    const poolGlow = createPrimPool(grp, matAmberGlow, "cabanas_night_cornice_wash");

    const mbT = poolTrim.get(1800);
    const mbG = poolGlow.get(600);

    // Continuous classical cornice moldings wrapping main rectangular perimeter & 4 corner torreones
    mbT.addCorniceProfile(0, wingTopY - 0.55, -1.4, 0, 0.58, null, colCanteraLight, {
      wrapRect: [57.2, 39.0],
      height: 0.58,
      groundY: wingTopY - 1,
    });
    // Mid-height horizontal stringcourse on split front facade ONLY (leaving entrance_main open!)
    const splitW = 28.5 - 2.9;
    mbT.addBox(-2.9 - splitW * 0.5, 6.22, facadeZ + 0.16, splitW, 0.22, 0.34, colCanteraLight, { groundY: 6.0 });
    mbT.addBox(2.9 + splitW * 0.5, 6.22, facadeZ + 0.16, splitW, 0.22, 0.34, colCanteraLight, { groundY: 6.0 });

    // Subtle warm-amber night architectural cornice uplight strips (strictly outside portal!)
    mbG.addBox(-19.5, wingTopY - 0.58, facadeZ + 0.36, 17.5, 0.06, 0.08, colAmber, { groundY: wingTopY - 1, aoStrength: 0.02 });
    mbG.addBox(19.5, wingTopY - 0.58, facadeZ + 0.36, 17.5, 0.06, 0.08, colAmber, { groundY: wingTopY - 1, aoStrength: 0.02 });
    mbG.addBox(0, wingTopY - 0.58, rearZ - 0.36, 40.0, 0.06, 0.08, colAmber, { groundY: wingTopY - 1, aoStrength: 0.02 });

    // Roofline Stone Balustrades framing front, rear, and side wings
    addBalustradeRun(poolTrim, -19.8, 17.85, -10.0, 17.85, wingTopY, 1.05, colCantera, colCanteraLight, { spacing: 0.65 });
    addBalustradeRun(poolTrim, 10.0, 17.85, 19.8, 17.85, wingTopY, 1.05, colCantera, colCanteraLight, { spacing: 0.65 });
    addBalustradeRun(poolTrim, -19.8, -20.65, 19.8, -20.65, wingTopY, 1.05, colCantera, colCanteraLight, { spacing: 0.72 });
    for (const sx of [-1, 1]) {
      addBalustradeRun(poolTrim, sx * 28.35, -12.0, sx * 28.35, 9.2, wingTopY, 1.05, colCantera, colCanteraLight, { spacing: 0.72 });
    }

    // 4 Corner Torreon cornices, parapets & crowning urn finials
    const cTopY = podiumY + 10.1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 24.5;
        const cz = sz > 0 ? 14.0 : -16.8;
        mbT.addCorniceProfile(cx, cTopY - 0.52, cz, 0, 0.56, null, colCanteraLight, {
          wrapRect: [9.0, 9.0],
          height: 0.54,
          groundY: cTopY - 1,
        });
        for (const ox of [-4.1, 4.1]) {
          for (const oz of [-4.1, 4.1]) {
            addStoneUrn(poolUrns, cx + ox, cTopY, cz + oz, 0.88, colCanteraLight, cTopY);
          }
        }
      }
    }

    // Iconic Chapel crossing corner balustrades & monumental urn finials
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addStoneUrn(poolUrns, sx * 6.3, 15.8, crossZ + sz * 6.3, 1.25, colCanteraLight, 15.8);
      }
    }
    mbT.addCorniceProfile(0, 15.42, crossZ, 0, 0.62, null, colCanteraLight, {
      wrapRect: [13.6, 13.6],
      height: 0.52,
      groundY: 15.0,
    });
    // Pediment flanking acroteria urns
    addStoneUrn(poolUrns, -9.9, 9.34, 21.8, 0.85, colCanteraLight, 9.3);
    addStoneUrn(poolUrns, 9.9, 9.34, 21.8, 0.85, colCanteraLight, 9.3);
    addStoneUrn(poolUrns, 0, 13.05, 22.1, 0.92, colCanteraLight, 12.8);

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Iconic Cupula Tolsa to Y=34.0m, Barrel Vaults, Corner Domes & Azoteas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matTerra, "cabanas_terracotta_roofs");
    const poolStone = createPrimPool(grp, matCantera, "cabanas_cupula_tolsa_stone");
    const poolStucco = createPrimPool(grp, matStucco, "cabanas_cupula_ribs");
    const poolMetal = createPrimPool(grp, matMetal, "cabanas_cupula_finial_hvac");
    const poolGlow = createPrimPool(grp, matAmberGlow, "cabanas_lantern_glow");

    // Waterproofed terracotta azotea flat roof decks over wings & corner torreones
    const mbR = poolRoof.get(1800);
    mbR.addBox(0, wingTopY - 0.08, 14.0, 56.4, 0.16, 7.6, colTerra, { groundY: wingTopY - 0.2 });
    mbR.addBox(0, wingTopY - 0.08, -16.8, 56.4, 0.16, 7.6, colTerra, { groundY: wingTopY - 0.2 });
    for (const sx of [-1, 1]) {
      mbR.addBox(sx * 24.5, wingTopY - 0.08, -1.4, 7.6, 0.16, 22.4, colTerra, { groundY: wingTopY - 0.2 });
      // Subtle low terracotta skylights & discreet screened rooftop HVAC units on rear wings
      mbR.addBox(sx * 16.0, wingTopY + 0.36, -16.8, 2.8, 0.68, 2.2, colCantera, { groundY: wingTopY });
      poolMetal.get(200).addBox(sx * 24.5, wingTopY + 0.42, -11.5, 1.8, 0.80, 1.4, colRecinto, { groundY: wingTopY });
    }

    // 4 Corner Pavilion miniature octagonal tiled cupolas (iconic Hospicio silhouette!)
    const cTopY = podiumY + 10.1;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * 24.5;
        const cz = sz > 0 ? 14.0 : -16.8;
        mbR.addLathe(
          cx,
          cTopY,
          cz,
          [[3.8, 0], [3.2, 0.6], [2.4, 1.2], [1.4, 1.75], [0.45, 2.15], [0.0, 2.35]],
          8,
          colTerraBright,
          { groundY: cTopY }
        );
        poolMetal.get(80).addCylinder(cx, cTopY + 2.25, cz, 0.08, 0.03, 0.72, 6, colBronze, { groundY: cTopY + 2.2 });
      }
    }

    // Cruciform Chapel Terracotta Barrel-Vaulted Roofs (Nave & Transepts)
    addPatch(
      poolRoof,
      20,
      24,
      (u, v) => {
        const a = u * Math.PI;
        return [-Math.cos(a) * 6.5, naveTopY + Math.sin(a) * 2.45, -16.0 + v * 26.2];
      },
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 16)) % 2 === 0 ? colTerra : colTerraBright),
      { groundY: naveTopY, uvScaleU: 6, uvScaleV: 12 }
    );
    addPatch(
      poolRoof,
      20,
      18,
      (u, v) => {
        const a = u * Math.PI;
        return [-14.2 + v * 28.4, naveTopY + Math.sin(a) * 2.35, crossZ + Math.cos(a) * 5.4];
      },
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 18)) % 2 === 0 ? colTerra : colTerraBright),
      { groundY: naveTopY, uvScaleU: 12, uvScaleV: 5 }
    );
    // Half-dome rear apse terracotta roof
    mbR.addLathe(
      0,
      11.12,
      -16.2,
      [[4.95, 0], [4.4, 1.0], [3.2, 1.9], [1.6, 2.55], [0.0, 2.85]],
      16,
      colTerraBright,
      { groundY: 11.0 }
    );

    // =====================================================================
    // ICONIC CUPULA TOLSA (centered at (0, crossZ = -2.8), apex = 34.000m!)
    // =====================================================================
    const mbS = poolStone.get(4000);
    const mbSt = poolStucco.get(4000);

    // Cylindrical base drum plinth (Y: 15.8 -> 17.2m)
    mbS.addLathe(
      0,
      15.8,
      crossZ,
      [[6.0, 0], [6.0, 0.35], [5.55, 0.55], [5.55, 1.25], [5.80, 1.40]],
      28,
      colCantera,
      { groundY: 15.8 }
    );

    // Inner recessed drum core wall (Y: 17.2 -> 22.8m)
    mbSt.addCylinder(0, 17.2, crossZ, 4.48, 4.48, 5.6, 28, colStucco, { groundY: 17.2, capTop: false });

    // Peristyle ring of 16 fluted paired Doric columns (8 pairs flanking the 8 amber windows!)
    for (let i = 0; i < 8; i++) {
      const baseAng = (i / 8) * TAU;
      for (const dAng of [-0.085, 0.085]) {
        const a = baseAng + dAng;
        addClassicalColumn(
          poolStone,
          poolStucco,
          Math.cos(a) * 5.38,
          17.2,
          crossZ + Math.sin(a) * 5.38,
          0.32,
          5.6,
          { flutes: 10, col: colCanteraLight, trimCol: colCantera, groundY: 17.2 }
        );
      }
    }

    // Bold circular drum entablature & projecting gallery cornice (Y: 22.8 -> 24.05m)
    mbS.addLathe(
      0,
      22.8,
      crossZ,
      [
        [4.45, 0],
        [5.68, 0],
        [5.72, 0.32],
        [5.55, 0.42],
        [5.62, 0.82],
        [6.18, 1.05],
        [6.18, 1.28],
        [5.20, 1.32],
      ],
      32,
      colCanteraLight,
      { groundY: 22.5 }
    );

    // Circular upper balustrade parapet ring around cupola base (Y: 24.1 -> 25.0m)
    poolStone.get(1600).addRing(0, 24.08, crossZ, 5.52, 5.76, 0.16, 28, colCantera, { groundY: 24.0 });
    poolStone.get(1600).addRing(0, 24.84, crossZ, 5.50, 5.78, 0.16, 28, colCanteraLight, { groundY: 24.0 });
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      mbS.addCylinder(Math.cos(a) * 5.64, 24.24, crossZ + Math.sin(a) * 5.64, 0.08, 0.06, 0.60, 6, colCanteraLight, {
        groundY: 24.1,
        capTop: false,
        capBottom: false,
      });
    }

    // Warm-amber circular halo glow ring washing the peristyle soffit
    poolGlow.get(400).addRing(0, 22.66, crossZ, 4.72, 4.92, 0.08, 28, colAmber, { groundY: 22.5, aoStrength: 0.02 });

    // Sculpted Hemispherical Cupola Shell (Y: 24.1 -> 29.55m, smooth lathe)
    const domeProf = [];
    for (let s = 0; s <= 14; s++) {
      const t = s / 14;
      const phi = t * (Math.PI * 0.44);
      const r = Math.max(1.52, Math.cos(phi) * 5.05);
      const y = Math.sin(phi) * 5.55;
      domeProf.push([r, y]);
    }
    poolRoof.get(1200).addLathe(0, 24.05, crossZ, domeProf, 32, colTerraBright, { groundY: 24.0 });

    // 16 Proud stone ribs sweeping gracefully up the Cupola exterior
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const phi = t * (Math.PI * 0.44);
        const r = Math.max(1.58, Math.cos(phi) * 5.14);
        const y = 24.08 + Math.sin(phi) * 5.58;
        pts.push([ca * r, y, crossZ + sa * r]);
      }
      mbSt.addTube(pts, 0.14, 6, colCanteraLight, { groundY: 24.0 });
    }

    // Cupola collar ring + graceful 8-column Linternilla (lantern) (Y: 29.5 -> 32.6m)
    mbS.addRing(0, 29.40, crossZ, 1.35, 1.92, 0.45, 24, colCanteraLight, { groundY: 29.4 });
    poolGlow.get(400).addCylinder(0, 29.85, crossZ, 1.12, 1.12, 1.85, 16, colAmber, { groundY: 29.8, aoStrength: 0.02 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      mbS.addCylinder(Math.cos(a) * 1.48, 29.85, crossZ + Math.sin(a) * 1.48, 0.13, 0.11, 1.95, 8, colCanteraLight, {
        groundY: 29.8,
      });
    }
    // Lantern ogee mini-cupola cap (Y: 31.8 -> 33.1m)
    mbS.addLathe(
      0,
      31.78,
      crossZ,
      [[1.76, 0], [1.72, 0.22], [1.38, 0.42], [1.18, 0.72], [0.76, 1.05], [0.28, 1.28], [0.0, 1.36]],
      20,
      colCanteraLight,
      { groundY: 31.7 }
    );
    // Bronze crowning orb & neoclassical cross finial (exact top Y = 34.000m!)
    const mbMt = poolMetal.get(300);
    mbMt.addSphere(0, 33.24, crossZ, 0.22, 0.22, 0.22, 8, 10, colBronze, { groundY: 33.0 });
    mbMt.addCylinder(0, 33.40, crossZ, 0.045, 0.036, 0.60, 8, colBronze, { groundY: 33.4 });
    mbMt.addBox(0, 33.76, crossZ, 0.36, 0.055, 0.055, colBronze, { groundY: 33.5 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt pits, courtyard orange trees, bronze lamps, benches & bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matCantera, "cabanas_planters_benches");
    const poolMetal = createPrimPool(grp, matMetal, "cabanas_lamps_bollards");
    const poolGlow = createPrimPool(grp, matAmberGlow, "cabanas_lamp_globes");
    const poolTree = createPrimPool(grp, matBotanical, "cabanas_patio_plaza_trees");

    const mbS = poolStone.get(2000);
    const mbM = poolMetal.get(3200);
    const mbG = poolGlow.get(1200);

    // Sculpted bronze anti-ram bollards ringing Calle Cabanas banqueta curb (Z = +24.3, clear of central axis)
    for (let bx = -30.0; bx <= 30.01; bx += 3.0) {
      if (Math.abs(bx) < 3.6) continue;
      mbM.addLathe(bx, 0.16, 24.25, [[0.14, 0], [0.12, 0.12], [0.09, 0.72], [0.11, 0.80], [0.0, 0.90]], 10, colIron, {
        groundY: 0.16,
      });
    }

    // 8 Neoclassical Guadalajara cast-bronze streetlamps along +Z esplanade & -Z promenade
    const lampCoords = [
      [-28.0, 23.0], [-19.0, 23.0], [-12.0, 23.0], [12.0, 23.0], [19.0, 23.0], [28.0, 23.0],
      [-20.0, -24.5], [20.0, -24.5],
    ];
    for (const [lx, lz] of lampCoords) {
      mbM.addLathe(lx, 0.16, lz, [[0.24, 0], [0.22, 0.28], [0.12, 0.65], [0.085, 4.35]], 10, colIron, { groundY: 0.16 });
      mbG.addSphere(lx, 4.72, lz, 0.24, 0.30, 0.24, 8, 10, colAmber, { groundY: 4.5, aoStrength: 0.03 });
      mbM.addLathe(lx, 4.94, lz, [[0.18, 0], [0.28, 0.08], [0.04, 0.22], [0.0, 0.28]], 10, colIron, { groundY: 4.9 });
    }

    // 6 Carved cantera plaza benches along Calle Cabanas front esplanade
    for (const bx of [-24.0, -16.5, -13.0, 13.0, 16.5, 24.0]) {
      const bz = Math.abs(bx) > 18 ? 21.8 : 20.4;
      mbS.addBox(bx, 0.56, bz, 2.1, 0.10, 0.56, colCanteraLight, { groundY: 0.16 });
      mbS.addBox(bx - 0.80, 0.34, bz, 0.18, 0.36, 0.48, colCantera, { groundY: 0.16 });
      mbS.addBox(bx + 0.80, 0.34, bz, 0.18, 0.36, 0.48, colCantera, { groundY: 0.16 });
    }

    // Off-asphalt esplanade & courtyard tree pits with citrus/laurel/primavera clusters
    const esplanadeTrees = [
      [-28.8, 20.6, 7.6, colFoliage, 9501],
      [-22.2, 20.6, 7.2, colCitrus, 9502],
      [22.2, 20.6, 7.2, colCitrus, 9503],
      [28.8, 20.6, 7.6, colFoliage, 9504],
      [-27.5, -24.2, 7.0, colFoliage, 9505],
      [27.5, -24.2, 7.0, colFoliage, 9506],
    ];
    for (const [tx, tz, th, fCol, seed] of esplanadeTrees) {
      mbS.addRing(tx, 0.16, tz, 0.86, 1.16, 0.28, 12, colCantera, { groundY: 0.16 });
      poolTree.get(2800).addTreeCluster(tx, 0.16, tz, 1, 0.4, th, colParota, fCol, {
        seed,
        trunkSegs: 6,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.16,
      });
    }

    // Courtyard orange trees (Patio de los Naranjos!) in both twin patios
    for (const sx of [-1, 1]) {
      for (const pz of [-6.8, -1.6]) {
        const tx = sx * 13.6 + (pz < -4 ? -sx * 2.2 : sx * 2.2);
        mbS.addRing(tx, podiumY, pz, 0.65, 0.90, 0.30, 8, colTerra, { groundY: podiumY });
        poolTree.get(2800).addTreeCluster(tx, podiumY, pz, 1, 0.3, 5.2, colParota, colJade, {
          seed: 9520 + (sx > 0 ? 10 : 0) + Math.round(Math.abs(pz)),
          trunkSegs: 6,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: podiumY,
        });
      }
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Build hierarchical root with every NON-root required part + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts, "entrance_main"];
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
        localZ: facadeZ,
        widthM: 5.2,
        heightM: 5.4,
        hollowDepthM: 8.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL95();
