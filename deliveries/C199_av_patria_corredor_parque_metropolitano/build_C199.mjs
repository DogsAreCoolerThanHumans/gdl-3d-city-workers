#!/usr/bin/env node
/**
 * Wave-16 Guadalajara Corridor Shard Builder: C199
 * Av. Patria Corredor Parque Metropolitano — Tramo 1 (Av.)
 * License: MIT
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
const SHARD_ID = "C199";
const BUILDER_NAME = "build_C199.mjs";
const AUTHOR_ALIAS = "agyr";

const CFG = {
  "id": "C199",
  "preset": "boulevard_eclectic",
  "seed": 1288466963,
  "frontZ": 11,
  "backZ": -13,
  "xMin": -28.8,
  "xMax": 28.8,
  "accentHex": "#FFB74D",
  "secondaryAccentHex": "#FF6B00",
  "cocheraXs": [
    -23.25,
    22.74
  ],
  "volumes": [
    {
      "idx": 0,
      "isCenter": false,
      "isOuter": true,
      "x0": -28.8,
      "x1": -17.69,
      "floors": 4,
      "groundH": 4.14,
      "h": 13.91,
      "zFrontOff": -0.37,
      "wallHex": "#E2D5C2",
      "trimHex": "#BFA07E",
      "awningHex": "#8B442C",
      "roofHex": "#A84E32",
      "roofType": "tiled_gable",
      "hasArcade": true,
      "hasBalconies": true,
      "hasFins": false,
      "hasAwnings": true,
      "hasSolar": true,
      "hasTinaco": true,
      "hasHvac": true,
      "hasSkylight": false,
      "hasPergola": false,
      "parapetH": 0.81,
      "steppedParapet": false
    },
    {
      "idx": 1,
      "isCenter": false,
      "isOuter": false,
      "x0": -17.69,
      "x1": -7.83,
      "floors": 3,
      "groundH": 3.86,
      "h": 10.33,
      "zFrontOff": -0.28,
      "wallHex": "#E9E0D3",
      "trimHex": "#F0E7D8",
      "awningHex": "#8B442C",
      "roofHex": "#BF643E",
      "roofType": "tiled_gable",
      "hasArcade": true,
      "hasBalconies": true,
      "hasFins": false,
      "hasAwnings": true,
      "hasSolar": false,
      "hasTinaco": true,
      "hasHvac": true,
      "hasSkylight": false,
      "hasPergola": false,
      "parapetH": 0.99,
      "steppedParapet": false
    },
    {
      "idx": 2,
      "isCenter": true,
      "isOuter": false,
      "x0": -7.83,
      "x1": 7.83,
      "floors": 5,
      "groundH": 4.35,
      "h": 16,
      "zFrontOff": 0,
      "wallHex": "#B76840",
      "trimHex": "#F0E7D8",
      "awningHex": "#2D6A4F",
      "roofHex": "#BF643E",
      "roofType": "tiled_gable",
      "hasArcade": false,
      "hasBalconies": true,
      "hasFins": false,
      "hasAwnings": false,
      "hasSolar": false,
      "hasTinaco": true,
      "hasHvac": true,
      "hasSkylight": false,
      "hasPergola": false,
      "parapetH": 0.9,
      "steppedParapet": false
    },
    {
      "idx": 3,
      "isCenter": false,
      "isOuter": false,
      "x0": 7.83,
      "x1": 16.68,
      "floors": 3,
      "groundH": 3.88,
      "h": 10.06,
      "zFrontOff": -0.4,
      "wallHex": "#C47D4E",
      "trimHex": "#D8C2A4",
      "awningHex": "#2D6A4F",
      "roofHex": "#B5623D",
      "roofType": "tiled_gable",
      "hasArcade": false,
      "hasBalconies": true,
      "hasFins": false,
      "hasAwnings": true,
      "hasSolar": true,
      "hasTinaco": true,
      "hasHvac": true,
      "hasSkylight": false,
      "hasPergola": false,
      "parapetH": 0.98,
      "steppedParapet": false
    },
    {
      "idx": 4,
      "isCenter": false,
      "isOuter": true,
      "x0": 16.68,
      "x1": 28.8,
      "floors": 3,
      "groundH": 4.04,
      "h": 10.42,
      "zFrontOff": -0.4,
      "wallHex": "#E2D5C2",
      "trimHex": "#4A4139",
      "awningHex": "#2D6A4F",
      "roofHex": "#BF643E",
      "roofType": "tiled_gable",
      "hasArcade": true,
      "hasBalconies": true,
      "hasFins": false,
      "hasAwnings": true,
      "hasSolar": true,
      "hasTinaco": true,
      "hasHvac": true,
      "hasSkylight": false,
      "hasPergola": false,
      "parapetH": 0.89,
      "steppedParapet": false
    }
  ],
  "treeSpecs": [
    {
      "x": -26.8,
      "z": 13.75,
      "species": "jacaranda",
      "height": 8.16,
      "seed": 1288466963
    },
    {
      "x": -16.4,
      "z": 13.75,
      "species": "primavera",
      "height": 8.47,
      "seed": 1288467160
    },
    {
      "x": -8.4,
      "z": 13.75,
      "species": "laurel",
      "height": 8.65,
      "seed": 1288467357
    },
    {
      "x": 8.4,
      "z": 13.75,
      "species": "jacaranda",
      "height": 7.13,
      "seed": 1288467554
    },
    {
      "x": 16.4,
      "z": 13.75,
      "species": "primavera",
      "height": 7.59,
      "seed": 1288467751
    },
    {
      "x": 26.8,
      "z": 13.75,
      "species": "laurel",
      "height": 7.66,
      "seed": 1288467948
    },
    {
      "x": -21.5,
      "z": -15.5,
      "species": "primavera",
      "height": 8.59,
      "seed": 1288471963
    },
    {
      "x": -7.8,
      "z": -15.5,
      "species": "laurel",
      "height": 7.13,
      "seed": 1288472174
    },
    {
      "x": 7.8,
      "z": -15.5,
      "species": "jacaranda",
      "height": 7.63,
      "seed": 1288472385
    },
    {
      "x": 21.5,
      "z": -15.5,
      "species": "primavera",
      "height": 8.01,
      "seed": 1288472596
    }
  ],
  "lampXs": [
    -18.4,
    -12.4,
    -4.6,
    4.6,
    12.4,
    18.4
  ],
  "rearLampXs": [
    -14.8,
    -3.5,
    3.5,
    14.8
  ],
  "benchXs": [],
  "totemXs": [
    -5.8,
    5.8
  ]
};

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const found = (raw.shards ?? []).find((s) => s.id === id);
  if (!found) {
    throw new Error("Shard " + id + " not found in WORK_QUEUE.json");
  }
  return found;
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
  let current = grp.addPrimitive(materialIndex, baseName + "_" + (count++));
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + (count++));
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

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const scene = new GltfSceneBuilder(entry.id + "_Corridor_Scene");

  // Zero-Blue OLED PBR Material Library
  const matRoad = scene.addMaterial("Calzada_Asfalto_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Corredor_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.75,
    doubleSided: true,
  });
  const matTimberTerra = scene.addMaterial("Teja_Parota_Toldos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Obsidiana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Recessed", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.11,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Banqueta_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matOled = scene.addMaterial("Luminarias_OLED_Calidas", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  const colAsphalt = hexToLinear("#2D2824");
  const colAsphaltEdge = hexToLinear("#3B342E");
  const colConcrete = hexToLinear("#DCD2C4");
  const colConcreteAlt = hexToLinear("#CFC2B0");
  const colCurb = hexToLinear("#564D45");
  const colCantera = hexToLinear("#D8B890");
  const colTravertine = hexToLinear("#ECE2D2");
  const colIron = hexToLinear("#231F1C");
  const colBronze = hexToLinear("#9A6C40");
  const colParota = hexToLinear("#6C4226");
  const colParotaLight = hexToLinear("#96613A");
  const colTerra = hexToLinear("#B5623D");
  const colSolarPanel = hexToLinear("#3E2D20");
  const colObsidian = hexToLinear("#29231E");
  const colAmber = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#EAB43A");
  const colAccent = hexToLinear(CFG.accentHex);
  const colAccent2 = hexToLinear(CFG.secondaryAccentHex);
  const colJacaranda = hexToLinear("#9E6B98"); // Warm lilac, R >= B
  const colPrimavera = hexToLinear("#EAB43A");
  const colLaurel = hexToLinear("#2D6A4F");

  const FRONT_Z = CFG.frontZ;
  const BACK_Z = CFG.backZ;
  const nodeMap = new Map();

  // =========================================================================
  // 1. banqueta_016m_curb (64x44m base at Y=0.000, raised 0.16m sidewalks, ADA ramps, driveway aprons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const poolRoad = createPrimPool(grp, matRoad, "gdl_corridor_asphalt");
    const poolWalk = createPrimPool(grp, matConcrete, "gdl_banqueta_016m");
    const poolTact = createPrimPool(grp, matOled, "gdl_ada_tactile_markings");
    const poolGrate = createPrimPool(grp, matMetal, "gdl_drain_grates_manholes");

    // Full 64.0 x 44.0 m grounded datum base plate (minY = 0.0000 m)
    poolRoad.get(64).addBox(0, 0.006, 0.0, 64.0, 0.012, 44.0, colAsphalt, { groundY: 0.0 });

    // +Z Roadway lane patch (Z: 15.6..22.0) & -Z Alley patch (Z: -22.0..-17.4)
    addParametricPatch(
      poolRoad,
      48,
      6,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = 22.0 - v * 6.4;
        const crown = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => (v > 0.84 || v < 0.14 ? colAsphaltEdge : colAsphalt),
      { groundY: 0.0, uvScaleU: 16, uvScaleV: 3 }
    );
    addParametricPatch(
      poolRoad,
      36,
      4,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = -17.4 - v * 4.6;
        return [x, 0.012 + 0.012 * Math.sin(v * Math.PI), z];
      },
      (u, v) => (v > 0.80 || v < 0.16 ? colAsphaltEdge : colAsphalt),
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 2 }
    );

    // Crosswalk zebra markings & warm-amber centerline dashes + manholes
    const mbWk = poolWalk.get(1600);
    for (const cx of [-29.4, 29.4]) {
      for (let k = 0; k < 6; k++) {
        mbWk.addBox(cx, 0.025, 16.5 + k * 0.88, 2.5, 0.014, 0.44, colTravertine, { groundY: 0.0 });
      }
    }
    const mbMk = poolTact.get(1200);
    for (let d = -6; d <= 6; d++) {
      mbMk.addBox(d * 4.4, 0.024, 18.8, 2.1, 0.012, 0.15, colAmber, { groundY: 0.0, aoStrength: 0.08 });
    }
    const mbGr = poolGrate.get(2400);
    for (const mx of [-15.0, 0.0, 15.0]) {
      mbGr.addCylinder(mx, 0.015, 17.6, 0.44, 0.42, 0.020, 14, colIron, { groundY: 0.0 });
    }

    const isCornerRamp = (x, z) => Math.abs(x) > 28.4 && (z > 13.0 || z < -14.8);
    const isCochera = (x, z) =>
      z > 12.1 && CFG.cocheraXs.some((cx) => Math.abs(x - cx) < 1.85);

    const walkY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((32.0 - Math.abs(x)) / 3.6, 0, 1);
        const tz = z > 0 ? clamp((15.6 - z) / 2.6, 0, 1) : clamp((17.4 + z) / 2.6, 0, 1);
        return 0.018 + 0.142 * Math.min(1.0, (tx + tz) * 0.65);
      }
      if (isCochera(x, z)) {
        const tz = clamp((15.6 - z) / 3.5, 0, 1);
        return 0.018 + 0.142 * tz;
      }
      const joint = Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.05 ? 0.004 : 0.0;
      return 0.160 - joint;
    };

    // Continuous +Z 0.16m raised banqueta (Z: FRONT_Z..15.6)
    addParametricPatch(
      poolWalk,
      64,
      8,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = 15.6 - v * (15.6 - FRONT_Z);
        return [x, walkY(x, z), z];
      },
      (u, v, p) => {
        if (p[1] < 0.135) return colConcreteAlt;
        if (v < 0.12) return colCurb;
        return (Math.floor(u * 32) + Math.floor(v * 5)) % 2 === 0 ? colConcrete : colConcreteAlt;
      },
      { groundY: 0.0, uvScaleU: 24, uvScaleV: 2.3 }
    );

    // -Z Rear 0.16m raised banqueta (Z: -17.4..BACK_Z)
    addParametricPatch(
      poolWalk,
      48,
      6,
      (u, v) => {
        const x = -32.0 + u * 64.0;
        const z = BACK_Z - v * (BACK_Z + 17.4);
        return [x, walkY(x, z), z];
      },
      (u, v, p) => (p[1] < 0.135 ? colConcreteAlt : v > 0.86 ? colCurb : colConcrete),
      { groundY: 0.0, uvScaleU: 20, uvScaleV: 2.0 }
    );

    // -X & +X side banquetas wrapping full corridor block (X: -32..-28.8 and 28.8..32)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolWalk,
        6,
        24,
        (u, v) => {
          const x = (sx < 0 ? -32.0 : 28.8) + u * 3.2;
          const z = FRONT_Z - v * (FRONT_Z - BACK_Z);
          return [x, walkY(x, z), z];
        },
        (u) => ((sx < 0 ? u < 0.18 : u > 0.82) ? colCurb : colConcrete),
        { groundY: 0.0, uvScaleU: 1.6, uvScaleV: 12 }
      );
    }

    // Beveled concrete curb rails flanking +Z and -Z roadway edges (gapped at ramps & cocheras)
    let segs = [[-28.4, 28.4]];
    for (const cx of CFG.cocheraXs) {
      const next = [];
      for (const [a, b] of segs) {
        if (cx - 1.85 > a && cx + 1.85 < b) {
          next.push([a, cx - 1.85], [cx + 1.85, b]);
        } else {
          next.push([a, b]);
        }
      }
      segs = next;
    }
    for (const [a, b] of segs) {
      const w = b - a;
      if (w < 0.3) continue;
      mbWk.addBox((a + b) * 0.5, 0.088, 15.52, w, 0.148, 0.18, colCurb, { groundY: 0.0 });
      mbWk.addBox((a + b) * 0.5, 0.160, 15.56, w, 0.022, 0.12, colConcrete, { groundY: 0.0 });
    }
    mbWk.addBox(0, 0.088, -17.32, 56.8, 0.148, 0.18, colCurb, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbWk.addBox(sx * 31.92, 0.088, (FRONT_Z + BACK_Z) * 0.5, 0.18, 0.148, FRONT_Z - BACK_Z, colCurb, { groundY: 0.0 });
    }

    // Recessed driveway aprons (cocheras) with steel trench drainage grates
    for (const cx of CFG.cocheraXs) {
      mbWk.addBox(cx - 1.92, 0.095, 13.85, 0.14, 0.14, 3.5, colCurb, { groundY: 0.0 });
      mbWk.addBox(cx + 1.92, 0.095, 13.85, 0.14, 0.14, 3.5, colCurb, { groundY: 0.0 });
      for (let g = -4; g <= 4; g++) {
        mbGr.addBox(cx + g * 0.38, 0.145, 12.45, 0.24, 0.020, 0.28, colIron, { groundY: 0.08 });
      }
      mbGr.addBox(cx, 0.032, 15.46, 3.45, 0.024, 0.24, colIron, { groundY: 0.0 });
    }

    // 4 Corner yellow tactile ADA wheelchair ramp dome pads
    const mbTc = poolTact.get(4000);
    for (const sx of [-1, 1]) {
      for (const cz of [14.35, -16.15]) {
        const tx = sx * 30.2;
        mbTc.addBox(tx, 0.105, cz, 1.85, 0.022, 1.15, colTactile, { groundY: 0.0, aoStrength: 0.08 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbTc.addCylinder(tx + ix * 0.34, 0.116, cz + iz * 0.32, 0.044, 0.030, 0.018, 6, colAccent, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
      }
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (Open walkable +Z portal: 3.60m x 4.00m, 6.00m hollow foyer depth)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "gdl_entrance_stone");
    const poolWood = createPrimPool(grp, matTimberTerra, "gdl_entrance_parota");
    const poolMetal = createPrimPool(grp, matMetal, "gdl_entrance_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "gdl_entrance_open_doors");
    const poolGlow = createPrimPool(grp, matOled, "gdl_entrance_lighting");

    const mbSt = poolStone.get(5000);
    const mbWd = poolWood.get(3000);
    const mbMt = poolMetal.get(3000);
    const mbGl = poolGlass.get(1200);
    const mbOl = poolGlow.get(2400);

    // Flush threshold apron & exterior jamb pilasters framing exact clear 3.60m aperture [-1.80, +1.80]
    mbSt.addBox(0, 0.163, FRONT_Z + 0.40, 4.6, 0.018, 1.0, colTravertine, { groundY: 0.16 });
    for (const s of [-1, 1]) {
      mbSt.addBox(s * 2.02, 2.16, FRONT_Z - 0.02, 0.42, 4.02, 0.72, colTravertine, { groundY: 0.16 });
      mbSt.addCylinder(s * 2.28, 0.16, FRONT_Z + 0.28, 0.27, 0.24, 4.00, 18, colCantera, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.16,
      });
      mbSt.addBox(s * 2.28, 0.34, FRONT_Z + 0.28, 0.64, 0.36, 0.64, colTravertine, { groundY: 0.16 });
      mbSt.addBox(s * 2.28, 4.08, FRONT_Z + 0.28, 0.68, 0.26, 0.68, colTravertine, { groundY: 3.9 });
      // Open double glass-bronze pivot doors parked flat against inner vestibule walls at X = +/-1.83
      const dx = s * 1.83;
      mbGl.addBox(dx, 2.08, FRONT_Z - 0.90, 0.05, 3.74, 1.48, colAmber, { groundY: 0.16 });
      mbMt.addBox(dx, 2.08, FRONT_Z - 1.64, 0.08, 3.78, 0.08, colBronze, { groundY: 0.16 });
      mbMt.addCylinder(dx - s * 0.06, 1.15, FRONT_Z - 1.45, 0.018, 0.018, 1.35, 6, colBronze, { groundY: 1.0 });
    }

    // Sculpted lintel header & cantilevered marquee canopy strictly above Y = 4.18 m
    mbSt.addBox(0, 4.34, FRONT_Z + 0.08, 5.20, 0.36, 0.62, colCantera, { groundY: 4.16 });
    mbMt.addBox(0, 4.38, FRONT_Z + 1.02, 5.36, 0.28, 2.15, colIron, { groundY: 4.18 });
    mbWd.addBox(0, 4.56, FRONT_Z + 1.02, 5.48, 0.12, 2.24, colParota, { groundY: 4.3 });
    for (let k = -8; k <= 8; k++) {
      mbWd.addBox(k * 0.30, 4.21, FRONT_Z + 1.02, 0.11, 0.05, 1.98, colParotaLight, { groundY: 4.18 });
    }
    mbMt.addBox(0, 4.80, FRONT_Z + 2.06, 3.90, 0.34, 0.10, colIron, { groundY: 4.6 });
    mbOl.addBox(0, 4.80, FRONT_Z + 2.12, 3.62, 0.20, 0.04, colAccent, { groundY: 4.6, aoStrength: 0.04 });
    mbOl.addBox(0, 4.20, FRONT_Z + 1.85, 4.60, 0.03, 0.08, colAmber, { groundY: 4.1, aoStrength: 0.02 });
    for (const s of [-1, 1]) {
      mbMt.addTube(
        [[s * 2.40, 4.58, FRONT_Z + 1.88], [s * 2.40, 5.46, FRONT_Z + 0.10]],
        0.028,
        6,
        colBronze,
        { groundY: 4.5 }
      );
    }

    // Hollow 6.0m-deep interior foyer (X: -4.6..+4.6, Z: 5.0..11.0, Y: 0.16..4.18)
    addParametricPatch(
      poolStone,
      16,
      10,
      (u, v) => [-4.6 + u * 9.2, 0.163, FRONT_Z - v * 6.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colTravertine : colCantera),
      { groundY: 0.16, uvScaleU: 4.6, uvScaleV: 3.0 }
    );
    addParametricPatch(
      poolWood,
      16,
      8,
      (u, v) => [-4.6 + u * 9.2, 4.14 + 0.10 * Math.sin(u * Math.PI * 8), FRONT_Z - 6.0 + v * 6.0],
      colParotaLight,
      { groundY: 3.9, uvScaleU: 4.6, uvScaleV: 3.0, flip: false }
    );
    // Side walls & back wall
    mbSt.addBox(-4.52, 2.18, FRONT_Z - 3.0, 0.18, 4.04, 6.0, colTravertine, { groundY: 0.16 });
    mbSt.addBox(4.52, 2.18, FRONT_Z - 3.0, 0.18, 4.04, 6.0, colTravertine, { groundY: 0.16 });
    mbWd.addBox(0, 2.18, FRONT_Z - 5.91, 9.2, 4.04, 0.18, colParota, { groundY: 0.16 });

    // Side furnishings strictly outside central [-2.1, +2.1] walkable aisle
    mbSt.addCylinder(-3.45, 0.16, FRONT_Z - 3.3, 0.80, 0.78, 1.02, 14, colCantera, {
      flutes: 8,
      fluteDepth: 0.06,
      groundY: 0.16,
    });
    mbWd.addCylinder(-3.45, 1.18, FRONT_Z - 3.3, 0.90, 0.90, 0.07, 14, colParota, { groundY: 1.1 });
    mbWd.addBox(3.45, 0.42, FRONT_Z - 3.2, 0.82, 0.48, 2.50, colTerra, { groundY: 0.16 });
    mbSt.addCylinder(3.45, 0.16, FRONT_Z - 1.35, 0.36, 0.42, 0.56, 10, colTerra, { groundY: 0.16 });

    // Back foyer elevator portal trims & warm amber cove halos
    for (const ex of [-1.25, 1.25]) {
      mbMt.addBox(ex, 1.48, FRONT_Z - 5.78, 1.32, 2.60, 0.12, colBronze, { groundY: 0.16 });
      mbMt.addBox(ex, 1.46, FRONT_Z - 5.71, 1.08, 2.44, 0.05, colIron, { groundY: 0.16 });
    }
    mbOl.addBox(0, 3.16, FRONT_Z - 5.76, 4.40, 0.06, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.03 });
    for (const cz of [FRONT_Z - 1.8, FRONT_Z - 4.2]) {
      mbMt.addCylinder(0, 4.08, cz, 0.022, 0.022, 0.10, 6, colBronze, { groundY: 4.0 });
      mbOl.addRing(0, 4.04, cz, 0.56, 0.66, 0.045, 16, colAmber, { groundY: 3.9, aoStrength: 0.02 });
      mbOl.addRing(0, 4.00, cz, 0.28, 0.35, 0.04, 12, colAccent2, { groundY: 3.9, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. corridor_building_volumes (3 or 5 stepped 2-5 story Guadalajara buildings, hollow entrance split!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("corridor_building_volumes");
    const poolWall = createPrimPool(grp, matFacade, "gdl_corridor_walls");
    const poolTrim = createPrimPool(grp, matConcrete, "gdl_corridor_trim_arcades");
    const poolWood = createPrimPool(grp, matTimberTerra, "gdl_corridor_awnings_fins");
    const poolMetal = createPrimPool(grp, matMetal, "gdl_corridor_wrought_iron");
    const poolGlass = createPrimPool(grp, matGlass, "gdl_corridor_windows");
    const poolPlant = createPrimPool(grp, matBotanical, "gdl_balcony_planters");
    const poolGlow = createPrimPool(grp, matOled, "gdl_facade_warm_coves");

    const addWindowUnit = (mbWall, mbTrim, mbGlass, mbIron, wx, wy, wz, nx, nz, w, h, hasShutters) => {
      const yaw = Math.atan2(nx, nz);
      const fwd = (d) => [wx + nx * d, wz + nz * d];
      const [gx, gz] = fwd(0.03);
      mbGlass.addBox(gx, wy, gz, w, h, 0.06, colAmber, { yaw, groundY: wy - h * 0.5 });
      const [sx, sz] = fwd(0.11);
      mbTrim.addBox(sx, wy - h * 0.5 - 0.09, sz, w + 0.34, 0.16, 0.24, colTravertine, { yaw, groundY: wy - h * 0.5 });
      mbTrim.addBox(sx, wy + h * 0.5 + 0.10, sz, w + 0.38, 0.18, 0.24, colTravertine, { yaw, groundY: wy });
      // Side jamb moldings
      const tx = nz, tz = -nx;
      const [jx, jz] = fwd(0.07);
      mbTrim.addBox(jx - tx * (w * 0.5 + 0.07), wy, jz - tz * (w * 0.5 + 0.07), 0.14, h + 0.06, 0.14, colTravertine, { yaw, groundY: wy - h * 0.5 });
      mbTrim.addBox(jx + tx * (w * 0.5 + 0.07), wy, jz + tz * (w * 0.5 + 0.07), 0.14, h + 0.06, 0.14, colTravertine, { yaw, groundY: wy - h * 0.5 });
      // Mullion cross
      const [mx, mz] = fwd(0.065);
      mbIron.addBox(mx, wy, mz, 0.055, h, 0.05, colIron, { yaw, groundY: wy - h * 0.5 });
      mbIron.addBox(mx, wy + h * 0.14, mz, w, 0.055, 0.05, colIron, { yaw, groundY: wy });
      if (hasShutters) {
        const [shx, shz] = fwd(0.09);
        mbWall.addBox(shx - tx * (w * 0.5 + 0.26), wy, shz - tz * (w * 0.5 + 0.26), 0.28, h, 0.06, colParota, { yaw, groundY: wy - h * 0.5 });
        mbWall.addBox(shx + tx * (w * 0.5 + 0.26), wy, shz + tz * (w * 0.5 + 0.26), 0.28, h, 0.06, colParota, { yaw, groundY: wy - h * 0.5 });
      }
    };

    const addBalconyUnit = (bx, by, bz, nx, nz, bw, trimCol) => {
      const yaw = Math.atan2(nx, nz);
      const mbTr = poolTrim.get(360);
      const mbGl = poolGlass.get(120);
      const mbMt = poolMetal.get(900);
      const mbPl = poolPlant.get(400);
      const mbOl = poolGlow.get(80);

      // Tall recessed French window door
      mbGl.addBox(bx + nx * 0.04, by + 1.08, bz + nz * 0.04, bw * 0.68, 2.04, 0.07, colAmber, { yaw, groundY: by });
      mbMt.addBox(bx + nx * 0.07, by + 1.08, bz + nz * 0.07, 0.06, 2.04, 0.10, colIron, { yaw, groundY: by });
      mbTr.addBox(bx + nx * 0.11, by + 2.18, bz + nz * 0.11, bw * 0.78, 0.16, 0.22, trimCol, { yaw, groundY: by + 2.0 });

      // Cantilevered stone slab & corbel brackets
      mbTr.addBox(bx + nx * 0.48, by + 0.08, bz + nz * 0.48, bw, 0.16, 0.94, trimCol, { yaw, groundY: by });
      const tx = nz, tz = -nx;
      for (const cs of [-1, 1]) {
        mbTr.addBox(bx + nx * 0.34 + tx * cs * (bw * 0.36), by - 0.12, bz + nz * 0.34 + tz * cs * (bw * 0.36), 0.18, 0.24, 0.62, shadeColor(trimCol, 0.88), { yaw, groundY: by - 0.2 });
      }
      mbOl.addBox(bx + nx * 0.82, by - 0.01, bz + nz * 0.82, bw * 0.80, 0.024, 0.05, colAmber, { yaw, groundY: by - 0.1, aoStrength: 0.04 });

      // Wrought-iron perimeter guardrail & vertical balusters
      const hw = bw * 0.47;
      const pBL = [bx + nx * 0.06 - tx * hw, by + 1.02, bz + nz * 0.06 - tz * hw];
      const pFL = [bx + nx * 0.90 - tx * hw, by + 1.02, bz + nz * 0.90 - tz * hw];
      const pFR = [bx + nx * 0.90 + tx * hw, by + 1.02, bz + nz * 0.90 + tz * hw];
      const pBR = [bx + nx * 0.06 + tx * hw, by + 1.02, bz + nz * 0.06 + tz * hw];
      mbMt.addTube([pBL, pFL, pFR, pBR], 0.026, 4, colBronze, { groundY: by });
      const nSp = 4;
      for (let sp = 0; sp <= nSp; sp++) {
        const t = sp / nSp;
        const sx = pFL[0] + (pFR[0] - pFL[0]) * t;
        const sz = pFL[2] + (pFR[2] - pFL[2]) * t;
        mbMt.addCylinder(sx, by + 0.16, sz, 0.016, 0.016, 0.86, 4, colIron, { groundY: by, capTop: false, capBottom: false });
      }

      // Small terracotta planter box
      const plX = bx + nx * 0.72 + tx * (bw * 0.26);
      const plZ = bz + nz * 0.72 + tz * (bw * 0.26);
      mbTr.addBox(plX, by + 0.30, plZ, 0.64, 0.28, 0.28, colTerra, { yaw, groundY: by });
      mbPl.addSphere(plX, by + 0.51, plZ, 0.24, 0.17, 0.18, 4, 6, colLaurel, { groundY: by + 0.3 });
    };

    const addStorefrontBay = (wx, wz, nx, nz, bw, gh, awningCol, hasAwning, isPorton) => {
      const yaw = Math.atan2(nx, nz);
      const mbTr = poolTrim.get(200);
      const mbWd = poolWood.get(240);
      const mbMt = poolMetal.get(200);
      const mbGl = poolGlass.get(160);
      if (isPorton) {
        mbWd.addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, Math.min(3.5, bw), 2.76, 0.12, colParota, { yaw, groundY: 0.16 });
        mbTr.addBox(wx + nx * 0.14, 3.04, wz + nz * 0.14, Math.min(3.9, bw + 0.36), 0.24, 0.30, colCantera, { yaw, groundY: 2.9 });
        return;
      }
      mbGl.addBox(wx + nx * 0.03, 0.16 + gh * 0.45, wz + nz * 0.03, bw, gh * 0.64, 0.08, colAmber, { yaw, groundY: 0.16 });
      mbTr.addBox(wx + nx * 0.09, 0.46, wz + nz * 0.09, bw + 0.16, 0.58, 0.20, colCantera, { yaw, groundY: 0.16 });
      mbMt.addBox(wx + nx * 0.07, 0.16 + gh * 0.45, wz + nz * 0.07, 0.06, gh * 0.64, 0.10, colIron, { yaw, groundY: 0.16 });
      if (hasAwning) {
        const awD = 1.05;
        const awY = 0.16 + gh * 0.78;
        mbWd.addBox(wx + nx * (awD * 0.5), awY, wz + nz * (awD * 0.5), bw + 0.18, 0.12, awD, awningCol, { yaw, groundY: awY - 0.1 });
        mbWd.addBox(wx + nx * awD, awY - 0.16, wz + nz * awD, bw + 0.18, 0.24, 0.08, shadeColor(awningCol, 0.85), { yaw, groundY: awY - 0.3 });
      }
    };

    for (const vol of CFG.volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const fz = FRONT_Z + vol.zFrontOff;
      const depth = fz - BACK_Z;
      const cz = (fz + BACK_Z) * 0.5;
      const wallCol = hexToLinear(vol.wallHex);
      const trimCol = hexToLinear(vol.trimHex);
      const awningCol = hexToLinear(vol.awningHex);
      const mbWl = poolWall.get(2000);
      const mbTr = poolTrim.get(3200);
      const mbGl = poolGlass.get(1600);
      const mbMt = poolMetal.get(2400);
      const mbWd = poolWood.get(2400);

      // Structural building shell: SPLIT central volume cleanly around hollow entrance_main & 6.0m foyer!
      if (vol.isCenter) {
        const leftW = -4.60 - vol.x0;
        const rightW = vol.x1 - 4.60;
        // Left & right solid ground wings
        mbWl.addBox(vol.x0 + leftW * 0.5, 0.16 + vol.groundH * 0.5, cz, leftW, vol.groundH, depth, wallCol, { groundY: 0.16 });
        mbWl.addBox(4.60 + rightW * 0.5, 0.16 + vol.groundH * 0.5, cz, rightW, vol.groundH, depth, wallCol, { groundY: 0.16 });
        // Rear solid core behind 6.0m foyer (Z: BACK_Z .. fz - 6.0)
        const rearD = depth - 6.0;
        mbWl.addBox(0, 0.16 + vol.groundH * 0.5, BACK_Z + rearD * 0.5, 9.20, vol.groundH, rearD, wallCol, { groundY: 0.16 });
        // Split front (+Z) cheek walls framing the exact 3.60m hollow doorway [-1.80, +1.80]
        mbWl.addBox(-3.20, 0.16 + vol.groundH * 0.5, fz - 0.22, 2.80, vol.groundH, 0.44, wallCol, { groundY: 0.16 });
        mbWl.addBox(3.20, 0.16 + vol.groundH * 0.5, fz - 0.22, 2.80, vol.groundH, 0.44, wallCol, { groundY: 0.16 });
        // Upper lintel + upper stories resting cleanly on top of ground floor (Y: 0.16 + groundH .. 0.16 + h)
        const upperH = vol.h - vol.groundH;
        mbWl.addBox(cx, 0.16 + vol.groundH + upperH * 0.5, cz, w, upperH, depth, wallCol, { groundY: 0.16 + vol.groundH });
      } else {
        mbWl.addBox(cx, 0.16 + vol.h * 0.5, cz, w, vol.h, depth, wallCol, { groundY: 0.16 });
      }

      // Ground-floor stone plinth dado along street & rear faces
      if (vol.isCenter) {
        mbTr.addBox((vol.x0 - 1.82) * 0.5, 0.54, fz + 0.04, (-1.82 - vol.x0), 0.76, 0.12, colCantera, { groundY: 0.16 });
        mbTr.addBox((1.82 + vol.x1) * 0.5, 0.54, fz + 0.04, (vol.x1 - 1.82), 0.76, 0.12, colCantera, { groundY: 0.16 });
      } else {
        mbTr.addBox(cx, 0.54, fz + 0.04, w + 0.06, 0.76, 0.12, colCantera, { groundY: 0.16 });
      }
      mbTr.addBox(cx, 0.54, BACK_Z - 0.04, w + 0.06, 0.76, 0.12, colCantera, { groundY: 0.16 });

      // Story stringcourses & classical top cornice wrapping 360 deg
      const upperStoryH = (vol.h - vol.groundH) / Math.max(1, vol.floors - 1);
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + vol.groundH + (f - 1) * upperStoryH;
        mbTr.addBox(cx, fy, fz + 0.12, w + 0.10, 0.18, 0.28, trimCol, { groundY: fy - 0.2 });
        mbTr.addBox(cx, fy, BACK_Z - 0.12, w + 0.10, 0.18, 0.28, trimCol, { groundY: fy - 0.2 });
      }
      mbTr.addCorniceProfile(cx, 0.16 + vol.h - 0.36, cz, 0, 0.38, null, trimCol, {
        wrapRect: [w + 0.10, depth + 0.10],
        height: 0.36,
        groundY: vol.h,
      });

      // Ground-floor Guadalajara arcade row (portales) — central volume strictly flanks entrance_main!
      if (vol.hasArcade) {
        if (vol.isCenter) {
          const leftBaySpan = -2.35 - (vol.x0 + 0.15);
          const nL = Math.max(1, Math.min(2, Math.floor(leftBaySpan / 2.6)));
          const bwL = leftBaySpan / nL;
          mbTr.addArcadeRow(vol.x0 + 0.15 + leftBaySpan * 0.5, 0.16, fz + 0.24, nL, bwL, vol.groundH - 0.15, 0.44, 0.44, trimCol, {
            segs: 8,
            groundY: 0.16,
          });
          const rightBaySpan = (vol.x1 - 0.15) - 2.35;
          const nR = Math.max(1, Math.min(2, Math.floor(rightBaySpan / 2.6)));
          const bwR = rightBaySpan / nR;
          mbTr.addArcadeRow(2.35 + rightBaySpan * 0.5, 0.16, fz + 0.24, nR, bwR, vol.groundH - 0.15, 0.44, 0.44, trimCol, {
            segs: 8,
            groundY: 0.16,
          });
        } else {
          const nBays = Math.max(2, Math.min(4, Math.floor((w - 0.4) / 2.9)));
          const bw = (w - 0.3) / nBays;
          mbTr.addArcadeRow(cx, 0.16, fz + 0.24, nBays, bw, vol.groundH - 0.15, 0.44, 0.46, trimCol, {
            segs: 8,
            groundY: 0.16,
          });
        }
      }

      // Ground-floor storefronts & vehicular portones aligned with cocheras
      const nStore = Math.max(2, Math.floor(w / 3.8));
      const stStep = w / nStore;
      for (let s = 0; s < nStore; s++) {
        const sx = vol.x0 + (s + 0.5) * stStep;
        if (vol.isCenter && Math.abs(sx) < 4.2) continue;
        const nearCochera = CFG.cocheraXs.some((cxPos) => Math.abs(sx - cxPos) < stStep * 0.65);
        if (nearCochera) continue;
        addStorefrontBay(sx, fz, 0, 1, Math.min(2.6, stStep - 1.1), vol.groundH, awningCol, vol.hasAwnings && !vol.hasArcade, false);
      }
      // Exact porton aligned strictly with cochera driveway apron
      for (const cxPos of CFG.cocheraXs) {
        if (cxPos > vol.x0 + 1.8 && cxPos < vol.x1 - 1.8) {
          addStorefrontBay(cxPos, fz, 0, 1, 3.2, vol.groundH, awningCol, false, true);
        }
      }
      // Rear ground-floor windows
      for (let s = 0; s < nStore; s++) {
        const sx = vol.x0 + (s + 0.5) * stStep;
        addStorefrontBay(sx, BACK_Z, 0, -1, Math.min(2.1, stStep - 1.3), vol.groundH, awningCol, false, false);
      }

      // Optional vertical parota / bronze brise-soleil fins on contemporary corridors
      if (vol.hasFins && vol.floors >= 3) {
        const finY0 = 0.16 + vol.groundH + 0.2;
        const finH = Math.max(2.0, vol.h - vol.groundH - 0.6);
        for (let fx = vol.x0 + 0.6; fx <= vol.x1 - 0.6; fx += 0.95) {
          mbWd.addBox(fx, finY0 + finH * 0.5, fz + 0.16, 0.08, finH, 0.22, colParotaLight, { groundY: finY0 });
        }
      }

      // Upper-story recessed framed windows & wrought-iron balconies (+Z front & -Z rear)
      const nUpper = Math.max(2, Math.round(w / 3.6));
      const uStep = w / nUpper;
      for (let f = 1; f < vol.floors; f++) {
        const floorBase = 0.16 + vol.groundH + (f - 1) * upperStoryH;
        const winY = floorBase + upperStoryH * 0.54;
        for (let b = 0; b < nUpper; b++) {
          const bx = vol.x0 + (b + 0.5) * uStep;
          const useBalc = vol.hasBalconies && (b % 2 === 0 || vol.isCenter) && !(vol.isCenter && Math.abs(bx) < 3.0 && f === 1);
          if (useBalc) {
            addBalconyUnit(bx, floorBase + 0.08, fz, 0, 1, Math.min(2.35, uStep - 0.8), trimCol);
          } else {
            addWindowUnit(mbWl, mbTr, mbGl, mbMt, bx, winY, fz, 0, 1, 1.35, 1.75, vol.roofType === "tiled_gable");
          }
          // Rear windows (+ every other balcony on rear)
          if (b % 2 === 0 && vol.hasBalconies && f === 1) {
            addBalconyUnit(bx, floorBase + 0.08, BACK_Z, 0, -1, 2.05, trimCol);
          } else {
            addWindowUnit(mbWl, mbTr, mbGl, mbMt, bx, winY, BACK_Z, 0, -1, 1.30, 1.65, false);
          }
        }
      }
    }

    // -X & +X end-wall articulated windows (full 360-degree facade treatment)
    const endPairs = [[-1, CFG.volumes[0]], [1, CFG.volumes[CFG.volumes.length - 1]]];
    for (const [sx, vol] of endPairs) {
      const ex = sx < 0 ? vol.x0 : vol.x1;
      const fz = FRONT_Z + vol.zFrontOff;
      const upperStoryH = (vol.h - vol.groundH) / Math.max(1, vol.floors - 1);
      const mbWl = poolWall.get(800);
      const mbTr = poolTrim.get(1200);
      const mbGl = poolGlass.get(600);
      const mbMt = poolMetal.get(600);
      for (const wz of [-8.8, -3.6, 1.6, 6.8]) {
        if (wz > fz - 1.5) continue;
        addWindowUnit(mbWl, mbTr, mbGl, mbMt, ex, 2.2, wz, sx, 0, 1.6, 2.1, false);
        for (let f = 1; f < vol.floors; f++) {
          const wy = 0.16 + vol.groundH + (f - 1) * upperStoryH + upperStoryH * 0.54;
          addWindowUnit(mbWl, mbTr, mbGl, mbMt, ex, wy, wz, sx, 0, 1.4, 1.75, vol.roofType === "tiled_gable");
        }
      }
    }

    nodeMap.set("corridor_building_volumes", scene.addNode({ name: "corridor_building_volumes", mesh: grp.index }));
  }

  // =========================================================================
  // 4. azotea_rooftops (barrel-tile terracotta roofs, white elastomeric azoteas, parapets, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const poolRoof = createPrimPool(grp, matTimberTerra, "gdl_azotea_decks_tiles");
    const poolParapet = createPrimPool(grp, matFacade, "gdl_azotea_parapets");
    const poolStone = createPrimPool(grp, matConcrete, "gdl_azotea_coping_tinacos");
    const poolMetal = createPrimPool(grp, matMetal, "gdl_azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matGlass, "gdl_azotea_skylights");

    for (let vi = 0; vi < CFG.volumes.length; vi++) {
      const vol = CFG.volumes[vi];
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const fz = FRONT_Z + vol.zFrontOff;
      const depth = fz - BACK_Z;
      const cz = (fz + BACK_Z) * 0.5;
      const ry = 0.16 + vol.h;
      const wallCol = hexToLinear(vol.wallHex);
      const trimCol = hexToLinear(vol.trimHex);
      const roofCol = hexToLinear(vol.roofHex);

      const mbP = poolParapet.get(1000);
      const mbS = poolStone.get(1200);
      const mbM = poolMetal.get(2400);
      const mbR = poolRoof.get(4000);

      if (vol.roofType === "tiled_gable") {
        // Authentic Guadalajara terracotta barrel-tile roof (teja de barro) capped cleanly under 18m
        const ridgeH = Math.min(1.55, Math.max(0.85, 17.20 - ry));
        mbR.addPitchedTileRoof(cx, ry, cz, Math.max(1.2, w - 0.62), ridgeH, depth - 0.10, roofCol, {
          ridgeAlong: "x",
          overhang: 0.22,
          tilePitch: 0.72,
          maxCourses: 18,
          groundY: ry,
        });
        // Low side party-wall parapets
        for (const px of [vol.x0 + 0.16, vol.x1 - 0.16]) {
          mbP.addBox(px, ry + 0.40, cz, 0.28, 0.80, depth, wallCol, { groundY: ry });
          mbS.addBox(px, ry + 0.83, cz, 0.36, 0.08, depth + 0.06, colTravertine, { groundY: ry });
        }
      } else {
        // Waterproof white elastomeric azotea slab with gentle drainage pitch
        addParametricPatch(
          poolRoof,
          12,
          12,
          (u, v) => [
            vol.x0 + 0.24 + u * (w - 0.48),
            ry + 0.03 + 0.05 * Math.hypot(u - 0.5, v - 0.5),
            BACK_Z + 0.24 + v * (depth - 0.48),
          ],
          roofCol,
          { groundY: ry, uvScaleU: 4, uvScaleV: 6 }
        );
        const ph = Math.min(vol.parapetH, Math.max(0.55, 17.6 - ry));
        mbP.addBox(cx, ry + ph * 0.5, fz - 0.16, w, ph, 0.30, wallCol, { groundY: ry });
        mbP.addBox(cx, ry + ph * 0.5, BACK_Z + 0.16, w, ph, 0.30, wallCol, { groundY: ry });
        mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, cz, 0.30, ph, depth, wallCol, { groundY: ry });
        mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, cz, 0.30, ph, depth, wallCol, { groundY: ry });
        // Coping caps
        mbS.addBox(cx, ry + ph + 0.04, fz - 0.16, w + 0.08, 0.08, 0.40, colTravertine, { groundY: ry });
        mbS.addBox(cx, ry + ph + 0.04, BACK_Z + 0.16, w + 0.08, 0.08, 0.40, colTravertine, { groundY: ry });
        mbS.addBox(vol.x0 + 0.16, ry + ph + 0.04, cz, 0.40, 0.08, depth + 0.08, colTravertine, { groundY: ry });
        mbS.addBox(vol.x1 - 0.16, ry + ph + 0.04, cz, 0.40, 0.08, depth + 0.08, colTravertine, { groundY: ry });

        if (vol.steppedParapet && ry + ph + 0.55 < 17.75) {
          mbP.addBox(cx, ry + ph + 0.22, fz - 0.16, Math.min(5.6, w * 0.48), 0.44, 0.32, trimCol, { groundY: ry + ph });
          mbS.addBox(cx, ry + ph + 0.47, fz - 0.16, Math.min(5.8, w * 0.50), 0.08, 0.42, colTravertine, { groundY: ry + ph });
        }
      }

      // Skylight pyramid on flat azoteas
      if (vol.hasSkylight) {
        mbS.addBox(cx, ry + 0.20, cz + 1.8, 2.8, 0.36, 3.2, colTravertine, { groundY: ry });
        poolGlass.get(300).addLathe(cx, ry + 0.38, cz + 1.8, [[1.62, 0], [0.95, 0.42], [0.0, 0.72]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.36,
        });
      }

      // Zero-Blue Solar Water Heater Array (warm bronze/obsidian absorber + horizontal tank)
      if (vol.hasSolar) {
        const sx = cx - w * 0.22;
        const sz = cz - 5.2;
        const nCol = 2;
        for (let k = 0; k < nCol; k++) {
          const px = sx + (k - 0.5) * 2.2;
          mbM.addBox(px, ry + 0.32, sz - 0.72, 1.5, 0.62, 0.08, colObsidian, { groundY: ry });
          mbM.addBox(px, ry + 0.16, sz + 0.72, 1.5, 0.28, 0.08, colObsidian, { groundY: ry });
          // Warm copper-bronze collector plate (ZERO cool-blue!)
          mbM.addFlatQuad(
            [px - 0.85, ry + 0.18, sz + 0.85],
            [px + 0.85, ry + 0.18, sz + 0.85],
            [px + 0.85, ry + 0.68, sz - 0.68],
            [px - 0.85, ry + 0.68, sz - 0.68],
            colSolarPanel,
            { groundY: ry }
          );
          // Warm bronze manifold tubes
          for (let t = -2; t <= 2; t++) {
            mbM.addTube(
              [[px + t * 0.30, ry + 0.23, sz + 0.80], [px + t * 0.30, ry + 0.73, sz - 0.64]],
              0.032,
              5,
              colBronze,
              { groundY: ry }
            );
          }
          // Horizontal insulated stainless/bronze water tank
          mbS.addTube(
            [[px - 0.86, ry + 0.86, sz - 0.72], [px + 0.86, ry + 0.86, sz - 0.72]],
            0.26,
            10,
            colTravertine,
            { groundY: ry + 0.6 }
          );
        }
      }

      // Lathed Guadalajara tinaco (zero-blue charcoal/sandstone/terracotta)
      if (vol.hasTinaco) {
        const tx = cx + w * 0.26;
        const tz = cz - 4.8;
        mbM.addBox(tx, ry + 0.24, tz, 1.18, 0.44, 1.18, colObsidian, { groundY: ry });
        const tankCol = vi % 3 === 0 ? colObsidian : vi % 3 === 1 ? colCantera : colTerra;
        mbS.addLathe(
          tx,
          ry + 0.46,
          tz,
          [[0.52, 0], [0.55, 0.38], [0.50, 0.66], [0.55, 0.94], [0.22, 1.24], [0.0, 1.30]],
          14,
          tankCol,
          { groundY: ry + 0.44 }
        );
      }

      // Screened HVAC unit with fan ring
      if (vol.hasHvac) {
        const hx = cx + w * 0.20;
        const hz = cz + 0.4;
        mbS.addBox(hx, ry + 0.44, hz, 1.75, 0.84, 1.28, colConcreteAlt, { groundY: ry });
        mbM.addRing(hx, ry + 0.86, hz, 0.24, 0.42, 0.05, 12, colIron, { groundY: ry + 0.82 });
        // Acoustic louvre screen
        for (const sx of [-1, 1]) {
          mbM.addBox(hx + sx * 1.15, ry + 0.56, hz, 0.08, 1.08, 1.65, colBronze, { groundY: ry });
        }
        mbM.addBox(hx, ry + 0.56, hz + 0.82, 2.38, 1.08, 0.08, colBronze, { groundY: ry });
      }

      // Optional rooftop parota pergola on central building (strictly <= 17.85 m)
      if (vol.hasPergola && ry + 2.35 <= 17.90) {
        const pz = fz - 3.6;
        for (const px of [-2.4, 2.4]) {
          for (const dz of [-1.8, 1.8]) {
            mbM.addBox(cx + px, ry + 1.05, pz + dz, 0.14, 2.10, 0.14, colIron, { groundY: ry });
          }
        }
        for (let b = -4; b <= 4; b++) {
          mbR.addBox(cx, ry + 2.14, pz + b * 0.42, 5.4, 0.12, 0.10, colParotaLight, { groundY: ry + 2.0 });
        }
      }
    }

    nodeMap.set("azotea_rooftops", scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 5. street_trees_and_lamps (off-asphalt jacaranda/primavera/laurel trees, curved lamps, bollards, benches, totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_trees_and_lamps");
    const poolWell = createPrimPool(grp, matConcrete, "gdl_tree_pits_stone");
    const poolMetal = createPrimPool(grp, matMetal, "gdl_lamps_bollards_grates");
    const poolWood = createPrimPool(grp, matTimberTerra, "gdl_benches_parota");
    const poolTrees = createPrimPool(grp, matBotanical, "gdl_street_trees_foliage");
    const poolGlow = createPrimPool(grp, matOled, "gdl_lamp_globes_totems");

    const speciesColor = (sp) =>
      sp === "jacaranda" ? colJacaranda : sp === "primavera" ? colPrimavera : colLaurel;

    // Tree pits strictly on 0.16m raised banqueta (NEVER on asphalt!)
    for (const ts of CFG.treeSpecs) {
      poolWell.get(280).addRing(ts.x, 0.16, ts.z, 0.68, 0.94, 0.22, 14, colCantera, { groundY: 0.16 });
      poolMetal.get(280).addRing(ts.x, 0.165, ts.z, 0.28, 0.66, 0.025, 14, colBronze, { groundY: 0.16 });
      poolTrees.get(2400).addTreeCluster(
        ts.x,
        0.16,
        ts.z,
        1,
        0.0,
        ts.height,
        colParota,
        speciesColor(ts.species),
        {
          seed: ts.seed,
          trunkSegs: 6,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    const mbMt = poolMetal.get(4000);
    const mbGl = poolGlow.get(2400);
    const mbWd = poolWood.get(1800);
    const mbWl = poolWell.get(1200);

    // Curved streetlamp standards with warm-amber globes (+Z & -Z banquetas)
    const addStreetLamp = (lx, lz, curveDirZ) => {
      mbMt.addLathe(lx, 0.16, lz, [[0.21, 0], [0.19, 0.22], [0.12, 0.48], [0.09, 4.15]], 12, colIron, { groundY: 0.16 });
      mbMt.addTube(
        [[lx, 4.24, lz], [lx, 4.68, lz + curveDirZ * 0.42], [lx, 4.56, lz + curveDirZ * 0.88]],
        0.032,
        6,
        colBronze,
        { groundY: 4.1 }
      );
      mbGl.addSphere(lx, 4.40, lz + curveDirZ * 0.88, 0.20, 0.22, 0.20, 7, 10, colAmber, {
        groundY: 4.2,
        aoStrength: 0.04,
      });
      mbMt.addLathe(lx, 4.58, lz + curveDirZ * 0.88, [[0.22, 0], [0.12, 0.10], [0.0, 0.16]], 10, colIron, { groundY: 4.5 });
    };

    for (const lx of CFG.lampXs) addStreetLamp(lx, 15.10, -1);
    for (const lx of CFG.rearLampXs) addStreetLamp(lx, -16.85, 1);

    // Bollards flanking entrance_main corridor & ADA corners
    const bollardPts = [
      [-3.1, 14.95], [-2.1, 14.95], [2.1, 14.95], [3.1, 14.95],
      [-28.0, 14.95], [28.0, 14.95],
      [-28.0, -16.75], [28.0, -16.75],
    ];
    for (const [bx, bz] of bollardPts) {
      mbMt.addLathe(bx, 0.16, bz, [[0.11, 0], [0.095, 0.68], [0.105, 0.78], [0.07, 0.86], [0.0, 0.88]], 10, colIron, {
        groundY: 0.16,
      });
      mbGl.addRing(bx, 0.70, bz, 0.088, 0.102, 0.055, 10, colAccent, { groundY: 0.65, aoStrength: 0.04 });
    }

    // Parota & bronze promenade benches
    for (const bx of CFG.benchXs) {
      for (const s of [-0.18, 0.0, 0.18]) {
        mbWd.addBox(bx, 0.56, 14.52 + s, 1.92, 0.06, 0.14, colParotaLight, { groundY: 0.16 });
      }
      mbWd.addBox(bx, 0.82, 14.78, 1.92, 0.24, 0.06, colParota, { groundY: 0.5 });
      for (const ls of [-0.76, 0.76]) {
        mbMt.addBox(bx + ls, 0.36, 14.54, 0.10, 0.38, 0.54, colIron, { groundY: 0.16 });
        mbMt.addBox(bx + ls, 0.68, 14.76, 0.08, 0.36, 0.08, colBronze, { groundY: 0.5 });
      }
    }

    // Sculpted Guadalajara corridor signage totems
    for (const tx of CFG.totemXs) {
      mbWl.addBox(tx, 0.34, 14.35, 0.92, 0.36, 0.44, colCantera, { groundY: 0.16 });
      mbMt.addBox(tx, 1.48, 14.35, 0.72, 1.94, 0.20, colIron, { groundY: 0.5 });
      mbGl.addBox(tx, 1.66, 14.46, 0.54, 1.24, 0.04, colAccent, { groundY: 0.8, aoStrength: 0.04 });
      mbGl.addBox(tx, 1.66, 14.24, 0.54, 1.24, 0.04, colAccent2, { groundY: 0.8, aoStrength: 0.04 });
      mbMt.addBox(tx, 2.48, 14.35, 0.80, 0.08, 0.26, colBronze, { groundY: 2.3 });
    }

    nodeMap.set("street_trees_and_lamps", scene.addNode({ name: "street_trees_and_lamps", mesh: grp.index }));
  }

  // Exact root node hierarchy from entry.requiredParts
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error("Missing required part node: " + partName);
    }
    return idx;
  });

  const rootName = entry.id + "_Root";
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.district || "Corredor Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: FRONT_Z,
        widthM: 3.6,
        heightM: 4.0,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built " + entry.glbFile + ": " + stats.triangles + " tris | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]);
}

buildShard();
