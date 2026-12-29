#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L93
 * Palacio de Gobierno de Jalisco Fachada Barroca (Guadalajara Centro Historico)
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
const SHARD_ID = "L93";
const BUILDER_NAME = "build_L93.mjs";
const AUTHOR_ALIAS = "agyr";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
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

function addFinialUrn(mb, cx, y0, cz, scale, colStone, colTrim, groundY) {
  const s = scale;
  mb.addBox(cx, y0 + 0.22 * s, cz, 0.52 * s, 0.44 * s, 0.52 * s, shadeColor(colTrim, 0.95), { groundY });
  mb.addLathe(
    cx,
    y0 + 0.44 * s,
    cz,
    [
      [0.24 * s, 0.0],
      [0.14 * s, 0.14 * s],
      [0.28 * s, 0.42 * s],
      [0.24 * s, 0.64 * s],
      [0.12 * s, 0.78 * s],
      [0.20 * s, 0.90 * s],
      [0.09 * s, 1.06 * s],
      [0.0, 1.24 * s],
    ],
    12,
    colStone,
    { groundY }
  );
}

function buildL93() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L93_Palacio_de_Gobierno_de_Jalisco");

  // Warm Zero-Blue OLED PBR Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_Barroca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matCanteraDark = scene.addMaterial("Cantera_Basalto_Zocalo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.80,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Y_Cedro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Colonial_Ambar", {
    baseColorFactor: [0.32, 0.25, 0.18, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Plaza_De_Armas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matEmissive = scene.addMaterial("Luminarias_Ambar_Barroco", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette (strictly warm zero-blue)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraGold = hexToLinear("#C9A173");
  const colCanteraWarm = hexToLinear("#B78B5C");
  const colIvoryTrim = hexToLinear("#EAD8BE");
  const colTerracotta = hexToLinear("#8E4B32");
  const colBrickWarm = hexToLinear("#A8593A");
  const colCedar = hexToLinear("#5B3622");
  const colBasalt = hexToLinear("#3A3632");
  const colBasaltLight = hexToLinear("#564F49");
  const colIron = hexToLinear("#2A2522");
  const colBronze = hexToLinear("#A67542");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliageLight = hexToLinear("#447D54");
  const colPrimavera = hexToLinear("#E9A83B");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout (56m x 18m x 48m envelope, +Z facing Plaza de Armas / Av. Corona):
  //   Plaza plinth: X in [-28, 28], Z in [-24, 24], base Y = 0.000 -> deck Y = 0.160
  //   Palace outer walls: X in [-23.0, 23.0] (46m), Z in [-19.0, 16.0] (35m)
  //   +Z street-front facade strictly at Z = +16.00 m
  //   Open courtyard (patio central): X in [-11.5, 11.5], Z in [-8.5, 5.5]
  //   Ground floor Y: 0.16..5.36 (5.2m) | Piano nobile Y: 5.36..10.96 (5.6m) | Parapet top: 12.6m
  //   Corner belfry towers: ~16.2m | Central Baroque bell gable (espadana): ~17.9m
  //   entrance_main cutout at X in [-1.7, 1.7], Y in [0.16, 4.16], Z = +16.00 (hollow vestibule depth 6.2m)

  const F_Z = 16.0;
  const B_Z = -19.0;
  const L_X = -23.0;
  const R_X = 23.0;
  const PLINTH_Y = 0.16;
  const FL2_Y = 5.36;
  const CORNICE_Y = 10.96;
  const ROOF_Y = 11.20;
  const CT_X0 = -11.5, CT_X1 = 11.5, CT_Z0 = -8.5, CT_Z1 = 5.5;
  const MID_Z = (F_Z + B_Z) * 0.5; // -1.5

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (minY = 0.0000 m, raised 0.16m Plaza de Armas Apron)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matCanteraDark, "l93_plaza_base");
    const poolDeck = createPrimPool(grp, matCantera, "l93_plaza_paving");
    const poolGlow = createPrimPool(grp, matEmissive, "l93_plaza_step_lights");

    // Solid grounding slab resting cleanly at Y = 0.0000
    poolBase.get(64).addBox(0, 0.06, 0, 56.0, 0.12, 48.0, colBasalt, { groundY: 0.0 });

    // 0.16m beveled perimeter recinto curbs
    const mbCb = poolBase.get(512);
    mbCb.addBox(0, 0.11, 23.84, 56.0, 0.10, 0.34, colBasaltLight, { groundY: 0.0 });
    mbCb.addBox(0, 0.11, -23.84, 56.0, 0.10, 0.34, colBasaltLight, { groundY: 0.0 });
    mbCb.addBox(-27.84, 0.11, 0, 0.34, 0.10, 47.4, colBasaltLight, { groundY: 0.0 });
    mbCb.addBox(27.84, 0.11, 0, 0.34, 0.10, 47.4, colBasaltLight, { groundY: 0.0 });

    // Subtle pillowed ashlar plaza stone paving around all 4 sides at Y = 0.160
    const addPlazaPatch = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolDeck,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          const seam = (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.08 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.08) ? -0.008 : 0.0;
          return [x, PLINTH_Y + seam, z];
        },
        (u, v, p) => {
          const checker = (Math.floor((p[0] + 30) * 0.5) + Math.floor((p[2] + 30) * 0.5)) % 2 === 0;
          const border = Math.abs(p[0]) > 25.4 || p[2] > 21.8 || p[2] < -21.8;
          if (border) return colBasaltLight;
          return checker ? colCanteraLight : shadeColor(colCanteraGold, 1.04);
        },
        { groundY: 0.0, uvScaleU: (x1 - x0) * 0.25, uvScaleV: (z1 - z0) * 0.25 }
      );
    };

    // Front +Z broad promenade, rear -Z, left/right side plazas (strictly flat & continuous)
    addPlazaPatch(-27.68, 27.68, 16.0, 23.68, 72, 16);
    addPlazaPatch(-27.68, 27.68, -23.68, -19.0, 64, 10);
    addPlazaPatch(-27.68, -23.0, -19.0, 16.0, 10, 48);
    addPlazaPatch(23.0, 27.68, -19.0, 16.0, 10, 48);

    // Ceremonial front stepped approach border (flush transition to entrance_main at Y=0.16)
    const mbSt = poolDeck.get(1500);
    mbSt.addBox(0, 0.145, 22.85, 11.4, 0.04, 1.5, colIvoryTrim, { groundY: 0.0 });
    mbSt.addBox(0, 0.162, 18.8, 7.6, 0.018, 5.6, colIvoryTrim, { groundY: 0.12 });
    // Flanking stone curb runner ribs defining the central processional carpet
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 3.85, 0.175, 19.6, 0.24, 0.045, 7.2, colCanteraGold, { groundY: 0.16 });
      mbSt.addBox(sx * 4.4, 0.13, 23.25, 0.9, 0.08, 0.9, colCanteraWarm, { groundY: 0.0 });
      poolGlow.get(64).addBox(sx * 3.85, 0.172, 19.6, 0.05, 0.018, 6.8, colAmber, { groundY: 0.16, aoStrength: 0.05 });
    }

    // Perimeter stepped apron skirt along -Z, -X, +X & +Z front edge for crisp street curb transition
    for (let k = -10; k <= 10; k++) {
      if (Math.abs(k) <= 2) continue;
      mbSt.addBox(k * 2.5, 0.08, 23.66, 2.38, 0.16, 0.36, colBasaltLight, { groundY: 0.0 });
    }
    // Side drainage grates
    const mbGr = poolBase.get(600);
    for (const gx of [-18.0, -10.5, 10.5, 18.0]) {
      mbGr.addBox(gx, 0.158, 22.9, 1.4, 0.02, 0.32, colIron, { groundY: 0.12 });
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (4-wing Palace around Open Patio Central)
  //    TRUE cutout on +Z wall: X in [-1.7, +1.7], Y in [0.16, 4.16] at Z = +16.00!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCantera, "l93_palace_masonry");
    const poolBase = createPrimPool(grp, matCanteraDark, "l93_palace_zocalo");
    const poolFloor = createPrimPool(grp, matTerracotta, "l93_courtyard_paving");

    const mbW = poolWall.get(8000);
    const mbZ = poolBase.get(4000);
    const wallH = CORNICE_Y - PLINTH_Y; // 10.80m

    // Checkered stone + terracotta courtyard floor at Y = 0.165
    addParametricPatch(
      poolFloor,
      36,
      24,
      (u, v) => [CT_X0 + u * (CT_X1 - CT_X0), PLINTH_Y + 0.01 + 0.008 * Math.sin(u * Math.PI * 18), CT_Z0 + v * (CT_Z1 - CT_Z0)],
      (u, v) => ((Math.floor(u * 18) + Math.floor(v * 12)) % 2 === 0 ? colTerracotta : colCanteraLight),
      { groundY: PLINTH_Y, uvScaleU: 12, uvScaleV: 8 }
    );

    // Central colonial courtyard octagonal fountain at (0, -1.5)
    const fzC = (CT_Z0 + CT_Z1) * 0.5;
    mbW.addLathe(0, PLINTH_Y, fzC, [[2.35, 0], [2.42, 0.22], [2.32, 0.72], [2.46, 0.84], [2.05, 0.84], [2.00, 0.25], [0.0, 0.25]], 8, colCanteraGold, { groundY: PLINTH_Y });
    mbW.addLathe(0, PLINTH_Y + 0.25, fzC, [[0.52, 0], [0.34, 0.45], [0.22, 1.05], [0.95, 1.28], [1.02, 1.42], [0.20, 1.44], [0.16, 2.05], [0.46, 2.22], [0.10, 2.55], [0.0, 2.75]], 12, colIvoryTrim, { groundY: PLINTH_Y + 0.25 });

    // Helper: Front +Z facade wall built with EXACT cutout X in [-1.7, 1.7], Y in [0.16, 4.16]
    // Behind the +Z arcade (depth 2.4m setback -> recessed inner ground wall sits at Z = 13.6m, except central portal block protrudes cleanly to Z = 16.0!)
    // Actually keep main front facade wall flush at Z = +16.0 for the central portal block X in [-4.5, 4.5], and arcade bays on [-23,-4.5] and [4.5,23] with recessed inner wall at Z = 13.4!
    // Ground-floor dark basalt zocalo plinth along perimeter
    mbZ.addBox(-13.75, PLINTH_Y + 0.55, 13.4, 18.5, 1.10, 0.5, colBasaltLight, { groundY: PLINTH_Y });
    mbZ.addBox(13.75, PLINTH_Y + 0.55, 13.4, 18.5, 1.10, 0.5, colBasaltLight, { groundY: PLINTH_Y });
    mbZ.addBox(-3.1, PLINTH_Y + 0.55, F_Z - 0.35, 2.8, 1.10, 0.72, colBasaltLight, { groundY: PLINTH_Y });
    mbZ.addBox(3.1, PLINTH_Y + 0.55, F_Z - 0.35, 2.8, 1.10, 0.72, colBasaltLight, { groundY: PLINTH_Y });

    // Central Front Portal Wall (+Z at Z = 16.00) with TRUE OPEN CUTOUT X in [-1.7, +1.7], Y in [0.16, 4.16]!
    mbW.addBox(-3.1, PLINTH_Y + 2.0, F_Z - 0.32, 2.8, 4.0, 0.64, colCanteraLight, { groundY: PLINTH_Y }); // Left bay (-4.5..-1.7)
    mbW.addBox(3.1, PLINTH_Y + 2.0, F_Z - 0.32, 2.8, 4.0, 0.64, colCanteraLight, { groundY: PLINTH_Y });  // Right bay (1.7..4.5)
    mbW.addBox(0, FL2_Y - 0.60, F_Z - 0.32, 9.0, 1.20, 0.64, colCanteraLight, { groundY: 4.16 });        // Upper lintel above Y=4.16!

    // Front Wings Recessed Ground Wall (behind arcade at Z = 13.4, Y = 0.16..5.36)
    mbW.addBox(-13.75, PLINTH_Y + 2.6, 13.4, 18.5, 5.2, 0.6, colCanteraGold, { groundY: PLINTH_Y });
    mbW.addBox(13.75, PLINTH_Y + 2.6, 13.4, 18.5, 5.2, 0.6, colCanteraGold, { groundY: PLINTH_Y });
    // Front Arcade Back Walkable Floor Slab (Z: 13.4..16.2) & Ceiling Soffit (Y = 5.16)
    mbZ.addBox(-13.75, PLINTH_Y + 0.04, 14.8, 18.6, 0.08, 2.8, colBasaltLight, { groundY: PLINTH_Y });
    mbZ.addBox(13.75, PLINTH_Y + 0.04, 14.8, 18.6, 0.08, 2.8, colBasaltLight, { groundY: PLINTH_Y });
    mbW.addBox(-13.75, FL2_Y - 0.14, 14.8, 18.6, 0.28, 2.8, shadeColor(colCanteraLight, 0.85), { groundY: FL2_Y });
    mbW.addBox(13.75, FL2_Y - 0.14, 14.8, 18.6, 0.28, 2.8, shadeColor(colCanteraLight, 0.85), { groundY: FL2_Y });

    // Front Wing Upper Piano Nobile Wall (full width X in [-23, 23] at Z = 15.65, Y = 5.36..10.96)
    addParametricPatch(
      poolWall,
      92,
      14,
      (u, v) => {
        const x = L_X + u * (R_X - L_X);
        const y = FL2_Y + v * (CORNICE_Y - FL2_Y);
        const rust = 0.025 * Math.abs(Math.sin(y * Math.PI * 1.5)) * (Math.abs(x) > 21.0 || Math.abs(x) < 4.5 ? 1.0 : 0.35);
        return [x, y, F_Z - 0.15 + rust];
      },
      (u, v) => (Math.floor(v * 14) % 2 === 0 ? colCanteraLight : shadeColor(colCanteraGold, 1.06)),
      { groundY: PLINTH_Y, uvScaleU: 23, uvScaleV: 3 }
    );
    // Front wing mass backing (between front wall and courtyard north edge CT_Z1 = 5.5)
    // Leave central vestibule open at X in [-4.4, 4.4], Z in [9.8, 16.0], Y < 4.8!
    mbW.addBox(-13.75, PLINTH_Y + wallH * 0.5, 9.45, 18.5, wallH, 7.9, colCanteraGold, { groundY: PLINTH_Y });
    mbW.addBox(13.75, PLINTH_Y + wallH * 0.5, 9.45, 18.5, wallH, 7.9, colCanteraGold, { groundY: PLINTH_Y });
    mbW.addBox(0, PLINTH_Y + wallH * 0.5, 7.65, 9.0, wallH, 4.3, colCanteraGold, { groundY: PLINTH_Y }); // behind vestibule (Z:5.5..9.8)
    mbW.addBox(0, 7.88, 12.9, 9.0, 6.16, 6.2, colCanteraGold, { groundY: 4.8 }); // upper floor above vestibule!

    // Rear (-Z) wing mass (Z: -19.0..-8.5, width 46m)
    mbW.addBox(0, PLINTH_Y + wallH * 0.5, -13.75, 46.0, wallH, 10.5, colCanteraLight, { groundY: PLINTH_Y });
    mbZ.addBox(0, PLINTH_Y + 0.55, B_Z - 0.04, 46.2, 1.10, 0.24, colBasaltLight, { groundY: PLINTH_Y });

    // West (-X) wing mass (X: -23.0..-11.5, Z: -8.5..5.5)
    mbW.addBox(-17.25, PLINTH_Y + wallH * 0.5, MID_Z, 11.5, wallH, 14.0, colCanteraLight, { groundY: PLINTH_Y });
    // East (+X) wing mass (X: +11.5..+23.0, Z: -8.5..5.5)
    mbW.addBox(17.25, PLINTH_Y + wallH * 0.5, MID_Z, 11.5, wallH, 14.0, colCanteraLight, { groundY: PLINTH_Y });

    // Side & Rear ground basalt zocalos
    mbZ.addBox(L_X - 0.04, PLINTH_Y + 0.55, MID_Z, 0.24, 1.10, 35.2, colBasaltLight, { groundY: PLINTH_Y });
    mbZ.addBox(R_X + 0.04, PLINTH_Y + 0.55, MID_Z, 0.24, 1.10, 35.2, colBasaltLight, { groundY: PLINTH_Y });

    // Sculpted rusticated corner quoins on all 4 outer corners
    for (const sx of [-1, 1]) {
      for (const sz of [F_Z - 0.1, B_Z + 0.1]) {
        const cx = sx * 22.88;
        for (let q = 0; q < 14; q++) {
          const qy = PLINTH_Y + 0.45 + q * 0.76;
          const longX = q % 2 === 0;
          mbW.addBox(
            cx + sx * 0.05,
            qy,
            sz + (sz > 0 ? 0.06 : -0.06),
            longX ? 0.92 : 0.54,
            0.66,
            longX ? 0.54 : 0.92,
            shadeColor(colIvoryTrim, 0.94 + (q % 3) * 0.03),
            { groundY: PLINTH_Y }
          );
        }
      }
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Ground Portales Arcades, Churrigueresque Central Portal & Courtyard Cloister)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "l93_arcades_baroque_portal");
    const poolAccent = createPrimPool(grp, matTerracotta, "l93_portal_medallion_relief");
    const poolBronze = createPrimPool(grp, matIronBronze, "l93_portal_crest_iron");

    const mbS = poolStone.get(16000);
    const mbA = poolAccent.get(2000);
    const mbBr = poolBronze.get(2000);

    // Front (+Z) Ground Arcade Portales — LEFT (X: -22.5..-4.5, 5 bays) & RIGHT (X: 4.5..22.5, 5 bays)
    // Strictly leaves central portal X in [-4.5, 4.5] completely unobstructed!
    mbS.addArcadeRow(-13.5, PLINTH_Y, F_Z - 0.35, 5, 3.6, 5.2, 0.78, 0.62, colCanteraGold, {
      segs: 12,
      keystone: true,
      groundY: PLINTH_Y,
    });
    mbS.addArcadeRow(13.5, PLINTH_Y, F_Z - 0.35, 5, 3.6, 5.2, 0.78, 0.62, colCanteraGold, {
      segs: 12,
      keystone: true,
      groundY: PLINTH_Y,
    });

    // Rear (-Z) engaged Colonial Arcade across full back facade
    mbS.addArcadeRow(0, PLINTH_Y, B_Z - 0.25, 11, 3.8, 5.2, 0.56, 0.62, colCanteraGold, {
      segs: 10,
      yaw: Math.PI,
      keystone: true,
      groundY: PLINTH_Y,
    });

    // Side (-X and +X) engaged Arcades
    mbS.addArcadeRow(L_X - 0.25, PLINTH_Y, MID_Z, 8, 4.0, 5.2, 0.52, 0.60, colCanteraGold, {
      segs: 10,
      yaw: -Math.PI * 0.5,
      keystone: true,
      groundY: PLINTH_Y,
    });
    mbS.addArcadeRow(R_X + 0.25, PLINTH_Y, MID_Z, 8, 4.0, 5.2, 0.52, 0.60, colCanteraGold, {
      segs: 10,
      yaw: Math.PI * 0.5,
      keystone: true,
      groundY: PLINTH_Y,
    });

    // Two-tier Inner Courtyard (Patio Central) Cloister Arcades
    const cloisterY2 = FL2_Y;
    for (const [cx, cz, cnt, bw, yaw] of [
      [0, CT_Z1 + 0.35, 6, 3.7, Math.PI],
      [0, CT_Z0 - 0.35, 6, 3.7, 0],
      [CT_X0 - 0.35, MID_Z, 4, 3.4, Math.PI * 0.5],
      [CT_X1 + 0.35, MID_Z, 4, 3.4, -Math.PI * 0.5],
    ]) {
      mbS.addArcadeRow(cx, PLINTH_Y, cz, cnt, bw, 5.1, 0.52, 0.50, colCanteraLight, { segs: 10, yaw, groundY: PLINTH_Y });
      mbS.addArcadeRow(cx, cloisterY2, cz, cnt, bw, 4.9, 0.46, 0.46, colIvoryTrim, { segs: 10, yaw, groundY: cloisterY2 });
    }

    // Monumental Central Churrigueresque Baroque Portal (+Z at X = 0.0, Z = 16.0..16.85)
    // Strictly frames X in [-1.7, 1.7], Y in [0.16, 4.16] WITHOUT blocking doorway!
    for (const side of [-1, 1]) {
      // Paired fluted estípite / Solomonic-style engaged columns flanking the doorway
      for (const xOff of [2.15, 3.15]) {
        const px = side * xOff;
        mbS.addBox(px, PLINTH_Y + 0.52, F_Z + 0.35, 0.78, 1.04, 0.82, colCanteraWarm, { groundY: PLINTH_Y });
        mbS.addCylinder(px, PLINTH_Y + 1.04, F_Z + 0.40, 0.28, 0.24, 3.65, 16, colIvoryTrim, {
          flutes: 8,
          fluteDepth: 0.09,
          rings: 4,
          entasis: 0.04,
          groundY: PLINTH_Y + 1.0,
        });
        mbS.addLathe(px, PLINTH_Y + 4.65, F_Z + 0.40, [[0.24, 0], [0.36, 0.20], [0.40, 0.36], [0.32, 0.48]], 12, colCanteraGold, { groundY: 4.5 });
      }
      // Second-tier Baroque portal pilasters framing the central Proclamation Balcony (Y = 5.5..10.9)
      for (const xOff of [2.25, 3.35]) {
        const px = side * xOff;
        mbS.addBox(px, FL2_Y + 0.38, F_Z + 0.32, 0.68, 0.76, 0.66, colCanteraWarm, { groundY: FL2_Y });
        mbS.addCylinder(px, FL2_Y + 0.76, F_Z + 0.36, 0.24, 0.21, 3.95, 16, colIvoryTrim, {
          flutes: 8,
          fluteDepth: 0.09,
          rings: 4,
          groundY: FL2_Y,
        });
        mbS.addBox(px, FL2_Y + 4.86, F_Z + 0.36, 0.68, 0.32, 0.68, colCanteraGold, { groundY: FL2_Y + 4.5 });
      }
    }

    // Carved broken entablature & arch surround strictly above Y = 4.16m!
    mbS.addArch(0, PLINTH_Y + 2.45, F_Z + 0.14, 4.4, 2.35, 0.62, 0.48, 16, colIvoryTrim, {
      spandrel: false,
      keystone: true,
      groundY: PLINTH_Y,
    });
    // Portal entablature cornice band (Y = 5.10..5.70)
    mbS.addCorniceProfile(0, 5.10, F_Z + 0.12, 8.8, 0.72, null, colIvoryTrim, { height: 0.54, groundY: 5.0 });
    // Upper broken mixtilinear Baroque pediment crowning the central balcony (Y = 10.2..12.6)
    mbS.addBox(-2.2, 11.15, F_Z + 0.40, 3.2, 0.46, 0.80, colIvoryTrim, { groundY: 10.8 });
    mbS.addBox(2.2, 11.15, F_Z + 0.40, 3.2, 0.46, 0.80, colIvoryTrim, { groundY: 10.8 });
    mbA.addLathe(0, 10.72, F_Z + 0.55, [[0.92, 0], [1.05, 0.55], [0.85, 1.05], [0.40, 1.38], [0.0, 1.50]], 14, colTerracotta, { groundY: 10.6 });
    mbBr.addRing(0, 11.12, F_Z + 0.86, 0.42, 0.58, 0.16, 16, colBronze, { groundY: 11.0 });

    // Engaged Piano Nobile pilasters marching cleanly between upper facade windows (+Z & -Z)
    for (const px of [-20.5, -16.8, -13.1, -9.4, -5.8, 5.8, 9.4, 13.1, 16.8, 20.5]) {
      mbS.addBox(px, FL2_Y + 2.75, F_Z + 0.12, 0.56, 5.3, 0.34, colCanteraGold, { groundY: FL2_Y });
      mbS.addBox(px, FL2_Y + 0.32, F_Z + 0.18, 0.72, 0.58, 0.44, colIvoryTrim, { groundY: FL2_Y });
      mbS.addBox(px, FL2_Y + 5.18, F_Z + 0.18, 0.76, 0.40, 0.48, colIvoryTrim, { groundY: FL2_Y + 4.8 });

      mbS.addBox(px, FL2_Y + 2.75, B_Z - 0.12, 0.54, 5.3, 0.30, colCanteraGold, { groundY: FL2_Y });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (Tall Baroque Windows, Cedar Shutters & Wrought-Iron Balconies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolStone = createPrimPool(grp, matCantera, "l93_window_surrounds");
    const poolGlass = createPrimPool(grp, matGlass, "l93_window_glazing");
    const poolWood = createPrimPool(grp, matTerracotta, "l93_cedar_shutters");
    const poolIron = createPrimPool(grp, matIronBronze, "l93_balcony_ironwork");
    const poolGlow = createPrimPool(grp, matEmissive, "l93_window_warm_sconces");

    const addBaroqueWindow = (wx, wy, wz, nx, nz, w, h, hasBalcony = true) => {
      const yaw = Math.atan2(nx, nz);
      const mbS = poolStone.get(400);
      const mbG = poolGlass.get(120);
      const mbW = poolWood.get(160);
      const mbI = poolIron.get(950);
      const mbO = poolGlow.get(80);

      // Carved stone jambs, sill, and curved Baroque hood pediment
      mbS.addBox(wx + nx * 0.08 - nz * (w * 0.5 + 0.14), wy + h * 0.5, wz + nz * 0.08 + nx * (w * 0.5 + 0.14), 0.24, h + 0.12, 0.28, colIvoryTrim, { yaw, groundY: wy });
      mbS.addBox(wx + nx * 0.08 + nz * (w * 0.5 + 0.14), wy + h * 0.5, wz + nz * 0.08 - nx * (w * 0.5 + 0.14), 0.24, h + 0.12, 0.28, colIvoryTrim, { yaw, groundY: wy });
      mbS.addBox(wx + nx * 0.14, wy + h + 0.18, wz + nz * 0.14, w + 0.62, 0.28, 0.38, colIvoryTrim, { yaw, groundY: wy + h });
      mbS.addBox(wx + nx * 0.16, wy + h + 0.42, wz + nz * 0.16, w * 0.72, 0.24, 0.42, colCanteraGold, { yaw, groundY: wy + h });

      // Deeply recessed window glazing + mullions + cedar side shutters
      mbG.addBox(wx - nx * 0.04, wy + h * 0.5, wz - nz * 0.04, w, h, 0.08, colAmber, { yaw, groundY: wy });
      mbW.addBox(wx + nx * 0.02, wy + h * 0.5, wz + nz * 0.02, 0.08, h, 0.10, colCedar, { yaw, groundY: wy });
      mbW.addBox(wx + nx * 0.02, wy + h * 0.58, wz + nz * 0.02, w, 0.08, 0.10, colCedar, { yaw, groundY: wy });
      mbW.addBox(wx + nx * 0.05 - nz * (w * 0.5 + 0.34), wy + h * 0.5, wz + nz * 0.05 + nx * (w * 0.5 + 0.34), 0.32, h * 0.94, 0.08, colCedar, { yaw, groundY: wy });
      mbW.addBox(wx + nx * 0.05 + nz * (w * 0.5 + 0.34), wy + h * 0.5, wz + nz * 0.05 - nx * (w * 0.5 + 0.34), 0.32, h * 0.94, 0.08, colCedar, { yaw, groundY: wy });

      if (hasBalcony) {
        // Projecting carved cantera slab & wrought-iron corbelled railing
        const bx = wx + nx * 0.52;
        const bz = wz + nz * 0.52;
        mbS.addBox(bx, wy - 0.10, bz, w + 0.85, 0.22, 1.04, colIvoryTrim, { yaw, groundY: wy });
        mbS.addBox(bx - nz * (w * 0.35), wy - 0.34, bz + nx * (w * 0.35), 0.26, 0.32, 0.72, colCanteraGold, { yaw, groundY: wy - 0.4 });
        mbS.addBox(bx + nz * (w * 0.35), wy - 0.34, bz - nx * (w * 0.35), 0.26, 0.32, 0.72, colCanteraGold, { yaw, groundY: wy - 0.4 });

        const railW = w * 0.5 + 0.34;
        const pBL = [wx + nx * 0.08 - nz * railW, wy + 1.02, wz + nz * 0.08 + nx * railW];
        const pFL = [wx + nx * 0.96 - nz * railW, wy + 1.02, wz + nz * 0.96 + nx * railW];
        const pFR = [wx + nx * 0.96 + nz * railW, wy + 1.02, wz + nz * 0.96 - nx * railW];
        const pBR = [wx + nx * 0.08 + nz * railW, wy + 1.02, wz + nz * 0.08 - nx * railW];
        mbI.addTube([pBL, pFL, pFR, pBR], 0.032, 6, colIron, { groundY: wy });
        for (let k = -4; k <= 4; k++) {
          const t = (k + 4) / 8;
          const sx = pFL[0] + (pFR[0] - pFL[0]) * t;
          const sz = pFL[2] + (pFR[2] - pFL[2]) * t;
          mbI.addCylinder(sx, wy + 0.02, sz, 0.018, 0.018, 0.98, 5, colIron, { groundY: wy, capTop: false, capBottom: false });
        }
        // Subtle warm amber under-balcony accent glow
        mbO.addBox(wx + nx * 0.78, wy - 0.22, wz + nz * 0.78, w * 0.85, 0.04, 0.08, colAmber, { yaw, groundY: wy - 0.3, aoStrength: 0.02 });
      }
    };

    // Front (+Z) grand central balcony (Grito balcony) & flanking piano nobile windows
    addBaroqueWindow(0, FL2_Y + 0.25, F_Z - 0.02, 0, 1, 2.45, 3.65, true);
    for (const wx of [-18.6, -15.0, -11.3, -7.6, 7.6, 11.3, 15.0, 18.6]) {
      addBaroqueWindow(wx, FL2_Y + 0.28, F_Z - 0.04, 0, 1, 1.65, 3.30, true);
      // Recessed doors behind ground arcade bays (Z = 13.72)
      addBaroqueWindow(wx, PLINTH_Y + 0.35, 13.72, 0, 1, 1.55, 3.20, false);
    }

    // Rear (-Z) windows
    for (const wx of [-18.6, -15.0, -11.3, -7.6, -3.8, 0, 3.8, 7.6, 11.3, 15.0, 18.6]) {
      addBaroqueWindow(wx, FL2_Y + 0.28, B_Z + 0.02, 0, -1, 1.55, 3.15, Math.abs(wx) < 16);
    }

    // Side (-X & +X) upper windows across 35m flanks
    for (const wz of [-14.0, -9.8, -5.6, -1.4, 2.8, 7.0, 11.2]) {
      addBaroqueWindow(L_X + 0.02, FL2_Y + 0.28, wz, -1, 0, 1.55, 3.10, true);
      addBaroqueWindow(R_X - 0.02, FL2_Y + 0.28, wz, 1, 0, 1.55, 3.10, true);
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (Entablatures, Almenas/Merlones, Urn Finials, Gargolas & Warm Strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matCantera, "l93_cornices_almenas");
    const poolGlow = createPrimPool(grp, matEmissive, "l93_cornice_amber_coves");
    const poolIron = createPrimPool(grp, matIronBronze, "l93_gargolas_crests");

    const mbS = poolStone.get(12000);
    const mbO = poolGlow.get(1200);
    const mbI = poolIron.get(1200);

    // Mid-level horizontal belt molding dividing ground & piano nobile
    mbS.addCorniceProfile(0, FL2_Y - 0.24, MID_Z, 0, 0.42, null, colIvoryTrim, {
      wrapRect: [46.2, 35.2],
      height: 0.44,
      groundY: FL2_Y - 0.4,
    });

    // Main outer roofline entablature wrap (Y = 10.65..11.35)
    mbS.addCorniceProfile(0, CORNICE_Y - 0.30, MID_Z, 0, 0.68, null, colIvoryTrim, {
      wrapRect: [46.3, 35.3],
      height: 0.66,
      groundY: CORNICE_Y - 0.5,
    });

    // Courtyard rim entablature wrap
    mbS.addCorniceProfile(0, CORNICE_Y - 0.22, MID_Z, 0, 0.40, null, colCanteraGold, {
      wrapRect: [23.2, 14.2],
      height: 0.46,
      groundY: CORNICE_Y - 0.5,
    });

    // Continuous roof parapet wall around perimeter (Y = 11.20..12.15)
    const pH = 0.94;
    mbS.addBox(0, ROOF_Y + pH * 0.5, F_Z - 0.24, 46.0, pH, 0.46, colCanteraGold, { groundY: ROOF_Y });
    mbS.addBox(0, ROOF_Y + pH * 0.5, B_Z + 0.24, 46.0, pH, 0.46, colCanteraGold, { groundY: ROOF_Y });
    mbS.addBox(L_X + 0.24, ROOF_Y + pH * 0.5, MID_Z, 0.46, pH, 34.4, colCanteraGold, { groundY: ROOF_Y });
    mbS.addBox(R_X - 0.24, ROOF_Y + pH * 0.5, MID_Z, 0.46, pH, 34.4, colCanteraGold, { groundY: ROOF_Y });

    // Dentil blocks under main cornice (+Z front & side eaves)
    for (let dx = -22.2; dx <= 22.2; dx += 0.95) {
      mbS.addBox(dx, CORNICE_Y - 0.36, F_Z + 0.34, 0.34, 0.24, 0.28, colCanteraWarm, { groundY: CORNICE_Y - 0.5 });
      mbS.addBox(dx, CORNICE_Y - 0.36, B_Z - 0.34, 0.34, 0.24, 0.28, colCanteraWarm, { groundY: CORNICE_Y - 0.5 });
    }
    for (let dz = -18.2; dz <= 15.2; dz += 1.05) {
      mbS.addBox(L_X - 0.34, CORNICE_Y - 0.36, dz, 0.28, 0.24, 0.34, colCanteraWarm, { groundY: CORNICE_Y - 0.5 });
      mbS.addBox(R_X + 0.34, CORNICE_Y - 0.36, dz, 0.28, 0.24, 0.34, colCanteraWarm, { groundY: CORNICE_Y - 0.5 });
    }

    // Baroque urn finials / almenas marching along +Z, -Z, -X, +X roof parapet
    for (let fx = -20.5; fx <= 20.5; fx += 3.4) {
      if (Math.abs(fx) < 3.8) continue;
      addFinialUrn(mbS, fx, ROOF_Y + pH, F_Z - 0.24, 0.85, colIvoryTrim, colCanteraWarm, ROOF_Y);
      addFinialUrn(mbS, fx, ROOF_Y + pH, B_Z + 0.24, 0.78, colIvoryTrim, colCanteraWarm, ROOF_Y);
    }
    for (let fz = -15.5; fz <= 12.5; fz += 3.5) {
      addFinialUrn(mbS, L_X + 0.24, ROOF_Y + pH, fz, 0.78, colIvoryTrim, colCanteraWarm, ROOF_Y);
      addFinialUrn(mbS, R_X - 0.24, ROOF_Y + pH, fz, 0.78, colIvoryTrim, colCanteraWarm, ROOF_Y);
    }

    // Carved bronze/stone rainwater gargolas projecting from main cornice
    for (const gx of [-18.5, -11.3, -4.8, 4.8, 11.3, 18.5]) {
      mbI.addCylinder(gx, CORNICE_Y + 0.16, F_Z + 0.45, 0.08, 0.06, 0.85, 8, colBronze, { groundY: CORNICE_Y });
    }

    // Warm-amber night-ready architectural emissive grazing strips tucked under cornice soffits
    mbO.addBox(0, CORNICE_Y - 0.34, F_Z + 0.12, 44.8, 0.06, 0.10, colAmber, { groundY: CORNICE_Y - 0.5, aoStrength: 0.02 });
    mbO.addBox(0, CORNICE_Y - 0.34, B_Z - 0.12, 44.8, 0.06, 0.10, colAmber, { groundY: CORNICE_Y - 0.5, aoStrength: 0.02 });
    mbO.addBox(L_X - 0.12, CORNICE_Y - 0.34, MID_Z, 0.10, 0.06, 33.8, colAmber, { groundY: CORNICE_Y - 0.5, aoStrength: 0.02 });
    mbO.addBox(R_X + 0.12, CORNICE_Y - 0.34, MID_Z, 0.10, 0.06, 33.8, colAmber, { groundY: CORNICE_Y - 0.5, aoStrength: 0.02 });
    mbO.addBox(-13.5, FL2_Y - 0.28, F_Z + 0.08, 18.0, 0.05, 0.08, colOrange, { groundY: FL2_Y - 0.4, aoStrength: 0.02 });
    mbO.addBox(13.5, FL2_Y - 0.28, F_Z + 0.08, 18.0, 0.05, 0.08, colOrange, { groundY: FL2_Y - 0.4, aoStrength: 0.02 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail (Terracotta Pitched Wings, Belfry Towers, Espadana Clock & Dome)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matTerracotta, "l93_terracotta_wing_roofs");
    const poolStone = createPrimPool(grp, matCantera, "l93_towers_espadana_cupola");
    const poolBronze = createPrimPool(grp, matIronBronze, "l93_bells_finials");
    const poolGlass = createPrimPool(grp, matGlass, "l93_skylight_lantern");
    const poolGlow = createPrimPool(grp, matEmissive, "l93_clock_amber_glow");

    const mbRf = poolRoof.get(10000);
    const mbSt = poolStone.get(8000);
    const mbBr = poolBronze.get(2000);
    const mbGl = poolGlass.get(800);
    const mbOw = poolGlow.get(400);

    // 4 terracotta barrel-tile pitched wing roofs surrounding the open patio central
    mbRf.addPitchedTileRoof(0, ROOF_Y, 10.75, 45.2, 1.85, 9.8, colTerracotta, { ridgeAlong: "x", tilePitch: 0.72, maxCourses: 30, overhang: 0.35, groundY: ROOF_Y });
    mbRf.addPitchedTileRoof(0, ROOF_Y, -13.75, 45.2, 1.85, 9.8, colTerracotta, { ridgeAlong: "x", tilePitch: 0.72, maxCourses: 30, overhang: 0.35, groundY: ROOF_Y });
    mbRf.addPitchedTileRoof(-17.25, ROOF_Y, MID_Z, 10.6, 1.85, 14.4, colBrickWarm, { ridgeAlong: "z", tilePitch: 0.72, maxCourses: 22, overhang: 0.35, groundY: ROOF_Y });
    mbRf.addPitchedTileRoof(17.25, ROOF_Y, MID_Z, 10.6, 1.85, 14.4, colBrickWarm, { ridgeAlong: "z", tilePitch: 0.72, maxCourses: 22, overhang: 0.35, groundY: ROOF_Y });

    // Flanking corner Baroque belfry towers (+Z corners X = ±19.8, Z = +12.8), rising to ~16.6m
    for (const sx of [-1, 1]) {
      const tx = sx * 19.8;
      const tz = 12.8;
      // Square cantera tower drum above parapet
      mbSt.addBox(tx, ROOF_Y + 1.45, tz, 4.6, 2.9, 4.6, colCanteraLight, { groundY: ROOF_Y });
      mbSt.addCorniceProfile(tx, ROOF_Y + 2.65, tz, 0, 0.38, null, colIvoryTrim, { wrapRect: [4.8, 4.8], height: 0.36, groundY: ROOF_Y + 2.4 });
      // Open arched belfry sides
      for (const yaw of [0, Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) {
        const dx = Math.sin(yaw) * 1.45;
        const dz = Math.cos(yaw) * 1.45;
        mbSt.addArch(tx + dx, ROOF_Y + 2.9, tz + dz, 3.2, 2.1, 0.42, 0.40, 10, colIvoryTrim, { yaw, spandrel: true, groundY: ROOF_Y + 2.8 });
      }
      // Hung bronze bell inside belfry
      mbBr.addLathe(tx, ROOF_Y + 3.45, tz, [[0.52, 0], [0.44, 0.14], [0.30, 0.62], [0.22, 0.88], [0.0, 0.96]], 12, colBronze, { groundY: ROOF_Y + 3.4 });
      // Octagonal tiled Baroque bell-dome cupola & finial (top ~17.3m)
      mbRf.addLathe(tx, ROOF_Y + 4.95, tz, [[2.15, 0], [2.05, 0.42], [1.65, 1.05], [0.95, 1.55], [0.35, 1.85], [0.0, 2.05]], 8, colTerracotta, { groundY: ROOF_Y + 4.9 });
      mbBr.addCylinder(tx, ROOF_Y + 6.9, tz, 0.06, 0.03, 0.72, 8, colBronze, { groundY: ROOF_Y + 6.8 });
      mbBr.addSphere(tx, ROOF_Y + 7.12, tz, 0.18, 0.18, 0.18, 6, 8, colBronze, { groundY: ROOF_Y + 6.8 });
    }

    // Central Iconic Baroque Bell Gable (Espadaña) with Clock Dial at (0, +15.72), apex ~17.9m
    mbSt.addBox(0, ROOF_Y + 2.1, F_Z - 0.30, 7.6, 4.2, 1.15, colCanteraLight, { groundY: ROOF_Y });
    mbSt.addArch(0, ROOF_Y + 1.8, F_Z - 0.25, 2.8, 2.2, 1.25, 0.38, 12, colIvoryTrim, { spandrel: true, keystone: true, groundY: ROOF_Y + 1.5 });
    mbBr.addLathe(0, ROOF_Y + 2.45, F_Z - 0.25, [[0.56, 0], [0.46, 0.16], [0.30, 0.65], [0.22, 0.95], [0.0, 1.05]], 12, colBronze, { groundY: ROOF_Y + 2.4 });
    // Stepped volute side wings & pinnacle crest
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 4.45, ROOF_Y + 1.45, F_Z - 0.26, 1.5, 2.9, 0.92, colCanteraGold, { groundY: ROOF_Y });
      addFinialUrn(mbSt, sx * 4.65, ROOF_Y + 2.9, F_Z - 0.26, 0.76, colIvoryTrim, colCanteraWarm, ROOF_Y + 2.8);
      addFinialUrn(mbSt, sx * 2.95, ROOF_Y + 4.2, F_Z - 0.26, 0.78, colIvoryTrim, colCanteraWarm, ROOF_Y + 4.0);
    }
    // Clock dial facing +Z vertically on front face of espadana
    const clkY = ROOF_Y + 1.05;
    const clkZ = F_Z + 0.30;
    const clkSegs = 20;
    for (let i = 0; i < clkSegs; i++) {
      const a0 = (i * Math.PI * 2) / clkSegs;
      const a1 = ((i + 1) * Math.PI * 2) / clkSegs;
      const rIn = 0.74, rOut = 0.90;
      const p0 = [Math.cos(a0) * rIn, clkY + Math.sin(a0) * rIn, clkZ + 0.08];
      const p1 = [Math.cos(a0) * rOut, clkY + Math.sin(a0) * rOut, clkZ + 0.08];
      const p2 = [Math.cos(a1) * rOut, clkY + Math.sin(a1) * rOut, clkZ + 0.08];
      const p3 = [Math.cos(a1) * rIn, clkY + Math.sin(a1) * rIn, clkZ + 0.08];
      mbBr.addFlatQuad(p0, p1, p2, p3, colBronze, { groundY: ROOF_Y + 0.5 });
      mbOw.addFlatQuad([0, clkY, clkZ + 0.05], [Math.cos(a0) * rIn, clkY + Math.sin(a0) * rIn, clkZ + 0.05], [Math.cos(a1) * rIn, clkY + Math.sin(a1) * rIn, clkZ + 0.05], [Math.cos(a1) * rIn, clkY + Math.sin(a1) * rIn, clkZ + 0.05], colAmber, { groundY: ROOF_Y + 0.5, aoStrength: 0.04 });
    }
    mbBr.addBox(0, clkY + 0.22, clkZ + 0.11, 0.06, 0.46, 0.04, colIron, { groundY: clkY });
    mbBr.addBox(0.18, clkY, clkZ + 0.11, 0.36, 0.06, 0.04, colIron, { groundY: clkY });
    // Central apex pedestal & wrought-iron crest (Y max ~17.9m)
    mbSt.addBox(0, ROOF_Y + 4.95, F_Z - 0.30, 2.4, 1.5, 0.98, colIvoryTrim, { groundY: ROOF_Y + 4.2 });
    mbSt.addLathe(0, ROOF_Y + 5.7, F_Z - 0.30, [[0.85, 0], [0.55, 0.45], [0.22, 0.85], [0.0, 1.0]], 10, colCanteraGold, { groundY: ROOF_Y + 5.5 });
    mbBr.addCylinder(0, ROOF_Y + 6.55, F_Z - 0.30, 0.05, 0.025, 0.65, 8, colBronze, { groundY: ROOF_Y + 6.5 });

    // Rear central glazed octagonal atrium lantern/cupola on -Z wing
    mbSt.addLathe(0, ROOF_Y + 1.15, -13.75, [[2.6, 0], [2.5, 0.85], [2.7, 1.1], [2.3, 1.15]], 8, colIvoryTrim, { groundY: ROOF_Y + 1.0 });
    mbGl.addLathe(0, ROOF_Y + 2.30, -13.75, [[2.25, 0], [1.95, 0.95], [1.15, 1.72], [0.0, 2.05]], 8, colAmber, { groundY: ROOF_Y + 2.2 });
    mbBr.addCylinder(0, ROOF_Y + 4.25, -13.75, 0.07, 0.03, 0.65, 8, colBronze, { groundY: ROOF_Y + 4.2 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (Colonial Lamps, Bollards, Benches & Off-Asphalt Planter Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matCantera, "l93_planters_bollards");
    const poolIron = createPrimPool(grp, matIronBronze, "l93_lamps_benches_iron");
    const poolWood = createPrimPool(grp, matTerracotta, "l93_bench_slats");
    const poolGlow = createPrimPool(grp, matEmissive, "l93_lantern_globes");
    const poolTree = createPrimPool(grp, matFoliage, "l93_plaza_trees");

    const mbS = poolStone.get(6000);
    const mbI = poolIron.get(8000);
    const mbW = poolWood.get(1200);
    const mbG = poolGlow.get(2500);
    const mbT = poolTree.get(12000);

    // 12 Colonial Plaza de Armas Streetlamps (clear of central entrance path X in [-4, 4])
    const lamps = [
      [-24.0, 20.8], [-15.2, 20.8], [-6.8, 20.8], [6.8, 20.8], [15.2, 20.8], [24.0, 20.8],
      [-25.6, 5.5], [-25.6, -8.5], [25.6, 5.5], [25.6, -8.5],
      [-14.5, -21.8], [14.5, -21.8],
    ];
    for (const [lx, lz] of lamps) {
      mbI.addLathe(lx, PLINTH_Y, lz, [[0.28, 0], [0.24, 0.35], [0.14, 0.85], [0.10, 3.85], [0.16, 4.05], [0.09, 4.25]], 10, colIron, { groundY: PLINTH_Y });
      mbG.addLathe(lx, PLINTH_Y + 4.25, lz, [[0.0, 0], [0.24, 0.16], [0.28, 0.42], [0.18, 0.62], [0.0, 0.68]], 10, colAmber, { groundY: PLINTH_Y + 4.0, aoStrength: 0.03 });
      mbI.addCylinder(lx, PLINTH_Y + 4.88, lz, 0.18, 0.02, 0.24, 8, colIron, { groundY: PLINTH_Y + 4.8 });
    }

    // 16 Carved Cantera Bollards lining Plaza perimeter (clear of +Z central entrance)
    for (const bx of [-22.0, -17.5, -13.0, -8.5, -5.0, 5.0, 8.5, 13.0, 17.5, 22.0]) {
      mbS.addLathe(bx, PLINTH_Y, 22.8, [[0.20, 0], [0.18, 0.20], [0.14, 0.82], [0.17, 0.94], [0.08, 1.06], [0.0, 1.12]], 10, colCanteraGold, { groundY: PLINTH_Y });
    }
    for (const bz of [-16.0, -4.0, 8.0]) {
      for (const sx of [-1, 1]) {
        mbS.addLathe(sx * 26.8, PLINTH_Y, bz, [[0.20, 0], [0.18, 0.20], [0.14, 0.82], [0.17, 0.94], [0.08, 1.06], [0.0, 1.12]], 10, colCanteraGold, { groundY: PLINTH_Y });
      }
    }

    // 4 Ornatet Wrought-Iron & Cedar Plaza Benches
    for (const [bx, bz] of [[-11.2, 19.2], [11.2, 19.2], [-19.5, 19.2], [19.5, 19.2]]) {
      mbW.addBox(bx, PLINTH_Y + 0.44, bz, 2.3, 0.09, 0.56, colCedar, { groundY: PLINTH_Y });
      mbW.addBox(bx, PLINTH_Y + 0.78, bz - 0.22, 2.3, 0.42, 0.08, colCedar, { groundY: PLINTH_Y });
      for (const sx of [-0.95, 0.95]) {
        mbI.addBox(bx + sx, PLINTH_Y + 0.40, bz, 0.12, 0.78, 0.62, colIron, { groundY: PLINTH_Y });
      }
    }

    // 6 Carved Cantera Raised Planters with Lush Guadalajara Laurel / Primavera Trees (4 corner courtyard + 4 outer plaza)
    const trees = [
      [-21.5, 19.8, 0.95, 6.4, colJade],
      [21.5, 19.8, 0.95, 6.6, colPrimavera],
      [-25.4, 12.2, 0.85, 6.2, colFoliageLight],
      [25.4, 12.2, 0.85, 6.2, colJade],
      [-25.4, -14.5, 0.85, 6.0, colPrimavera],
      [25.4, -14.5, 0.85, 6.0, colFoliageLight],
      [-7.2, -5.2, 0.78, 5.4, colJade],
      [7.2, -5.2, 0.78, 5.4, colPrimavera],
      [-7.2, 2.2, 0.78, 5.4, colFoliageLight],
      [7.2, 2.2, 0.78, 5.4, colJade],
    ];
    for (let i = 0; i < trees.length; i++) {
      const [tx, tz, rad, th, colF] = trees[i];
      mbS.addRing(tx, PLINTH_Y, tz, rad * 0.86, rad * 1.18, 0.34, 12, colCanteraGold, { groundY: PLINTH_Y });
      mbT.addTreeCluster(tx, PLINTH_Y + 0.16, tz, 1, 0.2, th, colCedar, colF, {
        seed: 9300 + i * 31,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: PLINTH_Y,
      });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main (Genuine Open Walkable Central Baroque Portal & 6.2m Hollow Vaulted Vestibule)
  //    Clear opening: X in [-1.7, +1.7] (3.4m), Y in [0.16, 4.16] (4.0m), Z = +16.00
  //    Hollow vestibule: X in [-4.2, +4.2], Z in [9.8, 16.0] (6.2m depth)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "l93_vestibule_stone");
    const poolFloor = createPrimPool(grp, matCanteraDark, "l93_vestibule_floor");
    const poolWood = createPrimPool(grp, matTerracotta, "l93_vestibule_doors");
    const poolBronze = createPrimPool(grp, matIronBronze, "l93_vestibule_hardware");
    const poolGlow = createPrimPool(grp, matEmissive, "l93_vestibule_lanterns");

    const mbSt = poolStone.get(4000);
    const mbFl = poolFloor.get(1500);
    const mbWd = poolWood.get(1500);
    const mbBr = poolBronze.get(1200);
    const mbGl = poolGlow.get(1200);

    // Threshold stone & checkered walkable vestibule floor (Z: 9.8..16.4)
    addParametricPatch(
      poolFloor,
      16,
      14,
      (u, v) => [-4.2 + u * 8.4, PLINTH_Y + 0.008, 9.8 + v * 6.4],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 6)) % 2 === 0 ? colBasaltLight : colIvoryTrim),
      { groundY: PLINTH_Y, uvScaleU: 4, uvScaleV: 3 }
    );

    // Sculpted inner stone portal jambs (clear aperture X in [-1.70, +1.70])
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 1.84, PLINTH_Y + 2.0, F_Z - 0.14, 0.28, 4.0, 0.86, colIvoryTrim, { groundY: PLINTH_Y });
      // Heavy carved colonial cedar doors swung OPEN flat against interior jambs!
      mbWd.addBox(side * 1.56, PLINTH_Y + 1.92, F_Z - 1.18, 0.12, 3.76, 1.58, colCedar, { groundY: PLINTH_Y });
      mbBr.addBox(side * 1.48, PLINTH_Y + 1.92, F_Z - 1.18, 0.04, 0.12, 1.54, colBronze, { groundY: PLINTH_Y + 1.5 });
      mbBr.addSphere(side * 1.42, PLINTH_Y + 1.25, F_Z - 1.78, 0.07, 0.07, 0.07, 6, 8, colBronze, { groundY: PLINTH_Y + 1.0 });
    }

    // Hollow vestibule side walls (X = ±4.2), rear wall (Z = 9.8), and coffered stone ceiling (Y = 4.55)
    mbSt.addBox(-4.2, PLINTH_Y + 2.25, 12.9, 0.36, 4.5, 6.2, colCanteraLight, { groundY: PLINTH_Y });
    mbSt.addBox(4.2, PLINTH_Y + 2.25, 12.9, 0.36, 4.5, 6.2, colCanteraLight, { groundY: PLINTH_Y });
    mbSt.addBox(0, PLINTH_Y + 2.25, 9.85, 8.6, 4.5, 0.36, colCanteraGold, { groundY: PLINTH_Y });
    mbSt.addBox(0, PLINTH_Y + 4.46, 12.9, 8.6, 0.24, 6.2, shadeColor(colIvoryTrim, 0.90), { groundY: PLINTH_Y + 4.2 });

    // Coffered ceiling ribs & rear inner archway doors leading toward patio central
    for (const cz of [11.2, 12.9, 14.6]) {
      mbSt.addBox(0, PLINTH_Y + 4.26, cz, 8.2, 0.20, 0.32, colCanteraWarm, { groundY: PLINTH_Y + 4.0 });
    }
    mbWd.addBox(0, PLINTH_Y + 1.85, 10.08, 2.8, 3.6, 0.14, colCedar, { groundY: PLINTH_Y });
    mbBr.addArch(0, PLINTH_Y + 1.9, 10.12, 3.1, 1.9, 0.24, 0.22, 12, colBronze, { spandrel: false, groundY: PLINTH_Y + 1.8 });

    // Suspended warm amber vestibule chandeliers
    for (const cz of [11.6, 14.2]) {
      mbBr.addCylinder(0, PLINTH_Y + 3.65, cz, 0.03, 0.03, 0.65, 8, colBronze, { groundY: PLINTH_Y + 3.5 });
      mbGl.addRing(0, PLINTH_Y + 3.52, cz, 0.48, 0.60, 0.08, 16, colAmber, { groundY: PLINTH_Y + 3.4, aoStrength: 0.02 });
      mbGl.addSphere(0, PLINTH_Y + 3.48, cz, 0.22, 0.26, 0.22, 6, 8, colOrange, { groundY: PLINTH_Y + 3.4, aoStrength: 0.02 });
    }
    // Unused import safety sanity: ensure fl is used cleanly
    void mbFl;

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => !p.endsWith("_Root"));
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) childNames.push("entrance_main");

  const childNodeIndices = childNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) throw new Error(`Missing node for part: ${name}`);
    return idx;
  });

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
    streetFrontAzimuthDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: "Av. Corona / Plaza de Armas",
        side: "+Z",
        localX: 0,
        localZ: F_Z,
        widthM: 3.4,
        heightM: 4.0,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL93();
