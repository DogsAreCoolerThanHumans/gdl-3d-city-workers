#!/usr/bin/env node
/**
 * Wave-8 Props Kitbash Shard Builder: P47
 * Kit Senaletica Vial Porticos Verdes y Placas de Calle (Guadalajara / Zapopan)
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
const SHARD_ID = "P47";
const BUILDER_NAME = "build_P47.mjs";
const AUTHOR_ALIAS = "agyr";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (!Number.isFinite(len) || len < 1e-9) return [0, 1, 0];
  return [x / len, y / len, z / len];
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
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v);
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.8));
      const dirShade = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.03 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06))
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

function addBoltRing(mb, cx, y0, cz, radius, count, rBolt, hBolt, rgba, opts = {}) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    const bx = cx + Math.cos(a) * radius;
    const bz = cz + Math.sin(a) * radius;
    // Washer collar + hex nut + threaded tip
    mb.addCylinder(bx, y0, bz, rBolt * 1.45, rBolt * 1.45, hBolt * 0.22, 8, shadeColor(rgba, 0.85), opts);
    mb.addCylinder(bx, y0 + hBolt * 0.22, bz, rBolt * 1.2, rBolt * 1.2, hBolt * 0.48, 6, rgba, opts);
    mb.addCylinder(bx, y0 + hBolt * 0.70, bz, rBolt * 0.82, rBolt * 0.76, hBolt * 0.35, 8, shadeColor(rgba, 0.92), opts);
  }
}

function addUprightPrism(mb, cx, cy, cz, radius, depth, segs, phase, rgba, opts = {}) {
  // Extruded regular polygon standing upright facing +Z / -Z (octagon stop sign, circular regulatory disc, etc.)
  const hz = depth * 0.5;
  const fPts = [];
  const bPts = [];
  for (let i = 0; i <= segs; i++) {
    const a = phase + (Math.PI * 2 * i) / segs;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    fPts.push([x, y, cz + hz]);
    bPts.push([x, y, cz - hz]);
  }
  const fCenter = mb.addVertex(cx, cy, cz + hz, 0, 0, 1, 0.5, 0.5, rgba);
  const fStart = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = phase + (Math.PI * 2 * i) / segs;
    mb.addVertex(fPts[i][0], fPts[i][1], fPts[i][2], 0, 0, 1, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), rgba);
  }
  for (let i = 0; i < segs; i++) {
    mb.addTriangle(fCenter, fStart + i, fStart + i + 1);
  }
  const bCol = shadeColor(rgba, 0.84);
  const bCenter = mb.addVertex(cx, cy, cz - hz, 0, 0, -1, 0.5, 0.5, bCol);
  const bStart = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = phase + (Math.PI * 2 * i) / segs;
    mb.addVertex(bPts[i][0], bPts[i][1], bPts[i][2], 0, 0, -1, 0.5 - 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), bCol);
  }
  for (let i = 0; i < segs; i++) {
    mb.addTriangle(bCenter, bStart + i + 1, bStart + i);
  }
  for (let i = 0; i < segs; i++) {
    mb.addFlatQuad(fPts[i], bPts[i], bPts[i + 1], fPts[i + 1], shadeColor(rgba, 0.90), opts);
  }
}

function addUprightRing(mb, cx, cy, cz, rIn, rOut, depth, segs, rgba, opts = {}) {
  // Extruded upright annular ring in XY plane facing +Z (speed sign border, beacon lens bezel)
  const hz = depth * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * 2 * i) / segs;
    const a1 = (Math.PI * 2 * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const fi0 = [cx + c0 * rIn, cy + s0 * rIn, cz + hz];
    const fi1 = [cx + c1 * rIn, cy + s1 * rIn, cz + hz];
    const fo0 = [cx + c0 * rOut, cy + s0 * rOut, cz + hz];
    const fo1 = [cx + c1 * rOut, cy + s1 * rOut, cz + hz];
    const bi0 = [cx + c0 * rIn, cy + s0 * rIn, cz - hz];
    const bi1 = [cx + c1 * rIn, cy + s1 * rIn, cz - hz];
    const bo0 = [cx + c0 * rOut, cy + s0 * rOut, cz - hz];
    const bo1 = [cx + c1 * rOut, cy + s1 * rOut, cz - hz];
    mb.addFlatQuad(fi0, fo0, fo1, fi1, rgba, opts);
    mb.addFlatQuad(bo0, bi0, bi1, bo1, shadeColor(rgba, 0.85), opts);
    mb.addFlatQuad(fo0, bo0, bo1, fo1, shadeColor(rgba, 0.92), opts);
    mb.addFlatQuad(bi0, fi0, fi1, bi1, shadeColor(rgba, 0.78), opts);
  }
}

function addArrowRelief(mb, cx, cy, cz, dir, scale, rgba, opts = {}) {
  if (dir === "up") {
    mb.addBox(cx, cy - 0.14 * scale, cz, 0.14 * scale, 0.34 * scale, 0.032, rgba, opts);
    mb.addFlatQuad(
      [cx - 0.22 * scale, cy + 0.02 * scale, cz + 0.017],
      [cx + 0.22 * scale, cy + 0.02 * scale, cz + 0.017],
      [cx, cy + 0.30 * scale, cz + 0.017],
      [cx, cy + 0.30 * scale, cz + 0.017],
      rgba,
      opts
    );
  } else if (dir === "right") {
    mb.addBox(cx - 0.10 * scale, cy - 0.10 * scale, cz, 0.12 * scale, 0.26 * scale, 0.032, rgba, opts);
    mb.addBox(cx + 0.04 * scale, cy + 0.02 * scale, cz, 0.26 * scale, 0.12 * scale, 0.032, rgba, opts);
    mb.addFlatQuad(
      [cx + 0.14 * scale, cy - 0.16 * scale, cz + 0.017],
      [cx + 0.34 * scale, cy + 0.02 * scale, cz + 0.017],
      [cx + 0.14 * scale, cy + 0.20 * scale, cz + 0.017],
      [cx + 0.14 * scale, cy + 0.20 * scale, cz + 0.017],
      rgba,
      opts
    );
  }
}

function buildP47() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P47_Kit_Senaletica_Vial_Porticos_Verdes_y_Placas_de_Calle");

  // Warm Zero-Blue OLED Guadalajara Road Signage PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Plinto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matSteel = scene.addMaterial("Acero_Galvanizado_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.32,
  });
  const matBronze = scene.addMaterial("Bronce_Herreria_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.34,
  });
  const matSignEnamel = scene.addMaterial("Esmalte_Vial_Verde_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.38,
    doubleSided: true,
  });
  const matCeramic = scene.addMaterial("Ceramica_Colonial_Placa", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Vitrina_Ambar", {
    baseColorFactor: [0.46, 0.38, 0.28, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Retroreflectivo_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.48, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json paletteHexes + warm Zero-Blue accents
  const colSand = hexToLinear("#D8CFC0");
  const colGrey = hexToLinear("#6B655E");
  const colSteelLight = hexToLinear("#9A948A");
  const colSteelDark = hexToLinear("#2C2926");
  const colTerra = hexToLinear("#B86B43");
  const colTerraRed = hexToLinear("#A83B28");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeBright = hexToLinear("#3B7A54");
  const colIvory = hexToLinear("#F4EFE6");
  const colBronze = hexToLinear("#9B6E40");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Layout bounds: X in [-11.8, +11.8] (23.6m <= 24m), Z in [-7.8, +7.8] (15.6m <= 16m), Y in [0.000, ~7.02m <= 7.2m]
  //   Row 1 (rear,  Z = -3.8): Module_A_Primary_Asset (full-span overhead green gantry, X: -9.3..+9.3)
  //   Row 2 (mid,   Z = +1.4): Module_B left (-10.0..-2.8), Module_G center (-2.0..+2.6), Module_C right (+3.8..+10.6)
  //   Row 3 (front, Z = +5.4): Module_E left (-10.8..-3.4), Module_D center (-2.4..+3.4), Module_F right (+4.4..+11.0)

  const nodeMap = new Map();
  const SLAB_Y = 0.025;

  // =========================================================================
  // 1. Module_A_Primary_Asset (Full-Span Overhead Green Highway Gantry "Portico Vial Verde")
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const poolConc = createPrimPool(grp, matConcrete, "p47_a_footings");
    const poolSt = createPrimPool(grp, matSteel, "p47_a_truss_steel");
    const poolSg = createPrimPool(grp, matSignEnamel, "p47_a_sign_panels");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_a_floodlights");

    const gz = -3.8;
    const spanX = 8.2;

    // Twin truss tower columns at X = ±8.2m on chamfered octagonal concrete pedestals
    for (const sx of [-1, 1]) {
      const tx = sx * spanX;
      const mbC = poolConc.get(1200);
      const mbS = poolSt.get(4000);
      mbC.addLathe(tx, 0.0, gz, [[0.96, 0.0], [0.92, 0.14], [0.78, 0.62], [0.72, 0.76], [0.0, 0.76]], 16, colSand, { groundY: 0.0 });
      mbC.addBox(tx, 0.78, gz, 1.08, 0.08, 1.18, colGrey, { groundY: 0.7 });
      mbS.addBox(tx, 0.86, gz, 0.92, 0.08, 1.04, colSteelDark, { groundY: 0.78 });
      addBoltRing(mbS, tx, 0.90, gz, 0.42, 10, 0.032, 0.068, colSteelLight, { groundY: 0.85 });

      for (const sz of [-1, 1]) {
        mbS.addCylinder(tx, 0.90, gz + sz * 0.34, 0.132, 0.115, 5.42, 16, colSteelLight, { groundY: 0.9, rings: 3 });
        for (const ry of [1.8, 3.0, 4.2, 5.2]) {
          mbS.addRing(tx, ry, gz + sz * 0.34, 0.115, 0.185, 0.095, 16, colSteelDark, { groundY: ry });
        }
      }
      // Welded diagonal lacing zig-zag + gusset cross-bars between front and back tower chords
      const levels = 8;
      for (let lv = 0; lv < levels; lv++) {
        const y0 = 1.02 + lv * 0.64;
        const y1 = y0 + 0.64;
        mbS.addTube([[tx, y0, gz - 0.34], [tx, y0, gz + 0.34]], 0.040, 10, colSteelLight, { groundY: y0 });
        if (lv % 2 === 0) {
          mbS.addTube([[tx, y0, gz - 0.34], [tx, y1, gz + 0.34]], 0.034, 10, colGrey, { groundY: y0 });
        } else {
          mbS.addTube([[tx, y0, gz + 0.34], [tx, y1, gz - 0.34]], 0.034, 10, colGrey, { groundY: y0 });
        }
      }
      mbS.addBox(tx, 6.38, gz, 0.42, 0.12, 0.94, colSteelDark, { groundY: 6.3 });
    }

    // Rear steel maintenance ladder + safety cage hoops up West tower (X = -8.2 - 0.34)
    {
      const lx = -spanX - 0.32;
      const mbS = poolSt.get(3500);
      mbS.addCylinder(lx, 0.85, gz - 0.22, 0.024, 0.024, 4.45, 8, colSteelDark, { groundY: 0.85 });
      mbS.addCylinder(lx, 0.85, gz + 0.22, 0.024, 0.024, 4.45, 8, colSteelDark, { groundY: 0.85 });
      for (let r = 0; r < 14; r++) {
        const ry = 1.12 + r * 0.30;
        mbS.addTube([[lx, ry, gz - 0.22], [lx, ry, gz + 0.22]], 0.014, 6, colSteelLight, { groundY: ry });
        if (r >= 4 && r % 3 === 0) {
          mbS.addRing(lx - 0.26, ry, gz, 0.30, 0.33, 0.035, 16, colSteelDark, { groundY: ry });
        }
      }
    }

    // Horizontal 3D box-truss bridge spanning X: -8.2..+8.2, Y: 5.05..6.05, Z: gz ± 0.34
    {
      const mbS = poolSt.get(8000);
      for (const cy of [5.05, 6.05]) {
        for (const sz of [-1, 1]) {
          mbS.addTube([[-spanX, cy, gz + sz * 0.34], [spanX, cy, gz + sz * 0.34]], 0.095, 14, colSteelLight, { groundY: cy });
        }
      }
      const bays = 22;
      const bayW = (spanX * 2) / bays;
      for (let b = 0; b <= bays; b++) {
        const bx = -spanX + b * bayW;
        mbS.addTube([[bx, 5.05, gz - 0.34], [bx, 6.05, gz - 0.34]], 0.036, 8, colGrey, { groundY: 5.0 });
        mbS.addTube([[bx, 5.05, gz + 0.34], [bx, 6.05, gz + 0.34]], 0.036, 8, colGrey, { groundY: 5.0 });
        mbS.addTube([[bx, 5.05, gz - 0.34], [bx, 5.05, gz + 0.34]], 0.034, 8, colGrey, { groundY: 5.0 });
        mbS.addTube([[bx, 6.05, gz - 0.34], [bx, 6.05, gz + 0.34]], 0.034, 8, colGrey, { groundY: 6.0 });
        if (b < bays) {
          const bxNext = bx + bayW;
          const up = b % 2 === 0;
          mbS.addTube([[bx, up ? 5.05 : 6.05, gz + 0.34], [bxNext, up ? 6.05 : 5.05, gz + 0.34]], 0.030, 8, colSteelLight, { groundY: 5.0 });
          mbS.addTube([[bx, up ? 5.05 : 6.05, gz - 0.34], [bxNext, up ? 6.05 : 5.05, gz - 0.34]], 0.030, 8, colSteelLight, { groundY: 5.0 });
          mbS.addTube([[bx, 5.05, gz - 0.34], [bxNext, 5.05, gz + 0.34]], 0.024, 6, colGrey, { groundY: 5.0 });
        }
      }
    }

    // Maintenance catwalk grating, toe-board, mid-rail & stanchions strictly inside [-7.75, +7.75]!
    {
      const mbS = poolSt.get(4000);
      mbS.addBox(0.0, 4.66, gz + 0.92, spanX * 1.90, 0.05, 0.56, colSteelDark, { groundY: 4.6 });
      mbS.addBox(0.0, 4.74, gz + 1.19, spanX * 1.90, 0.12, 0.03, colSteelLight, { groundY: 4.6 });
      for (let s = -28; s <= 28; s++) {
        mbS.addBox(s * 0.27, 4.695, gz + 0.92, 0.065, 0.02, 0.50, colSteelLight, { groundY: 4.6 });
      }
      mbS.addTube([[-spanX * 0.94, 5.42, gz + 1.18], [spanX * 0.94, 5.42, gz + 1.18]], 0.026, 8, colGrey, { groundY: 5.4 });
      mbS.addTube([[-spanX * 0.94, 5.08, gz + 1.18], [spanX * 0.94, 5.08, gz + 1.18]], 0.020, 6, colGrey, { groundY: 5.0 });
      for (let p = -8; p <= 8; p++) {
        const px = p * 0.96; // strictly inside [-7.68, +7.68]!
        mbS.addCylinder(px, 4.68, gz + 1.18, 0.022, 0.022, 0.74, 8, colGrey, { groundY: 4.6 });
      }
    }

    // 3 Overhead Guadalajara Green Highway Sign Panels mounted on +Z face of truss
    const panels = [
      { cx: -4.8, w: 4.4, h: 1.72, dir: "up", barW: [2.8, 2.2] },
      { cx: 0.0, w: 4.2, h: 1.72, dir: "up", barW: [2.6, 1.9] },
      { cx: 4.8, w: 4.0, h: 1.62, dir: "right", barW: [2.4, 2.0] },
    ];
    for (const pn of panels) {
      const py = 5.66;
      const pz = gz + 0.56;
      const mbS = poolSt.get(1500);
      const mbP = poolSg.get(1200);
      const mbO = poolOl.get(600);
      for (const ox of [-pn.w * 0.34, 0, pn.w * 0.34]) {
        mbS.addBox(pn.cx + ox, py, pz - 0.10, 0.11, pn.h + 0.16, 0.10, colSteelLight, { groundY: py });
        for (const oy of [-0.52, 0.52]) {
          mbS.addRing(pn.cx + ox, py + oy, pz - 0.22, 0.08, 0.125, 0.08, 12, colBronze, { groundY: py });
        }
      }
      mbP.addBox(pn.cx, py, pz, pn.w, pn.h, 0.08, colJade, { groundY: py - 0.8 });
      mbP.addBox(pn.cx, py, pz + 0.044, pn.w - 0.16, pn.h - 0.16, 0.02, colIvory, { groundY: py - 0.8 });
      mbP.addBox(pn.cx, py, pz + 0.056, pn.w - 0.30, pn.h - 0.30, 0.02, colJadeBright, { groundY: py - 0.8 });
      mbP.addBox(pn.cx - 0.35, py + 0.34, pz + 0.072, pn.barW[0], 0.17, 0.02, colIvory, { groundY: py });
      mbP.addBox(pn.cx - 0.50, py + 0.04, pz + 0.072, pn.barW[1], 0.14, 0.02, colIvory, { groundY: py });
      addArrowRelief(mbP, pn.cx + (pn.dir === "right" ? pn.w * 0.28 : 0.0), py - 0.38, pz + 0.072, pn.dir, 0.72, colIvory, { groundY: py - 0.5 });

      if (pn.dir === "right") {
        mbO.addBox(pn.cx + pn.w * 0.30, py + pn.h * 0.5 + 0.20, pz + 0.02, 1.15, 0.36, 0.08, colAmber, { groundY: py, aoStrength: 0.03 });
      }
      for (const lx of [-pn.w * 0.28, pn.w * 0.28]) {
        mbS.addTube([[pn.cx + lx, py + pn.h * 0.5 + 0.04, pz], [pn.cx + lx, py + pn.h * 0.5 + 0.22, pz + 0.48]], 0.024, 8, colSteelDark, { groundY: py });
        mbS.addBox(pn.cx + lx, py + pn.h * 0.5 + 0.18, pz + 0.54, 0.56, 0.08, 0.24, colSteelDark, { groundY: py });
        mbO.addBox(pn.cx + lx, py + pn.h * 0.5 + 0.13, pz + 0.54, 0.44, 0.03, 0.16, colAmber, { groundY: py, aoStrength: 0.02 });
      }
    }

    nodeMap.set("Module_A_Primary_Asset", scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_B_Corner_Or_Variant (Cantilevered L-Mast Highway Exit Gantry "Bandera Vial en L")
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const poolConc = createPrimPool(grp, matConcrete, "p47_b_pedestal");
    const poolSt = createPrimPool(grp, matSteel, "p47_b_mast_arm");
    const poolSg = createPrimPool(grp, matSignEnamel, "p47_b_exit_panel");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_b_beacon");

    const mbC = poolConc.get(1200);
    const mbS = poolSt.get(7000);
    const mbP = poolSg.get(2000);
    const mbO = poolOl.get(1200);

    const bx = -9.2;
    const bz = 1.4;
    mbC.addLathe(bx, 0.0, bz, [[0.86, 0.0], [0.80, 0.14], [0.66, 0.58], [0.62, 0.68], [0.0, 0.68]], 20, colSand, { groundY: 0.0 });
    mbS.addBox(bx, 0.72, bz, 0.88, 0.08, 0.88, colSteelDark, { groundY: 0.65 });
    addBoltRing(mbS, bx, 0.76, bz, 0.36, 10, 0.028, 0.068, colSteelLight, { groundY: 0.7 });

    mbS.addCylinder(bx, 0.76, bz, 0.28, 0.19, 5.20, 18, colSteelLight, { groundY: 0.76, rings: 4 });
    mbS.addBox(bx, 1.85, bz + 0.25, 0.22, 0.42, 0.06, colSteelDark, { groundY: 1.6 });
    for (const ry of [1.4, 2.5, 3.6, 4.7]) {
      mbS.addRing(bx, ry, bz, 0.20, 0.29, 0.085, 18, colBronze, { groundY: ry });
    }
    mbS.addLathe(bx, 5.96, bz, [[0.21, 0], [0.24, 0.08], [0.16, 0.18], [0.08, 0.24], [0.0, 0.30]], 18, colSteelDark, { groundY: 5.9 });

    // Curved cantilevered tubular arm + full diagonal web bracing
    const armPts = [];
    for (let k = 0; k <= 18; k++) {
      const t = k / 18;
      armPts.push([bx + t * 6.0, 4.95 + 0.38 * Math.sin(t * Math.PI * 0.6), bz]);
    }
    mbS.addTube(armPts, 0.11, 16, colSteelLight, { groundY: 4.9 });
    mbS.addTube([[bx, 5.75, bz], [bx + 3.0, 5.42, bz], [bx + 5.9, 5.31, bz]], 0.056, 12, colGrey, { groundY: 5.3 });
    for (let k = 1; k <= 9; k++) {
      const xk = bx + k * 0.60;
      const yBot = 4.95 + 0.38 * Math.sin((k / 10) * Math.PI * 0.6);
      const yTop = 5.75 - k * 0.045;
      mbS.addTube([[xk, yBot, bz], [xk, yTop, bz]], 0.028, 8, colSteelDark, { groundY: 5.0 });
      if (k < 9) {
        mbS.addTube([[xk, yBot, bz], [xk + 0.60, yTop - 0.045, bz]], 0.022, 6, colGrey, { groundY: 5.0 });
      }
    }

    const px = bx + 3.9;
    const py = 4.95;
    for (const ox of [-1.4, 0.0, 1.4]) {
      mbS.addBox(px + ox, py, bz + 0.08, 0.10, 1.56, 0.10, colSteelLight, { groundY: py });
    }
    mbP.addBox(px, py, bz + 0.18, 3.85, 1.48, 0.09, colJade, { groundY: py - 0.7 });
    mbP.addBox(px, py, bz + 0.23, 3.69, 1.32, 0.02, colIvory, { groundY: py - 0.7 });
    mbP.addBox(px, py, bz + 0.244, 3.55, 1.18, 0.02, colJadeBright, { groundY: py - 0.7 });
    mbP.addBox(px - 0.42, py + 0.28, bz + 0.26, 2.25, 0.15, 0.02, colIvory, { groundY: py });
    mbP.addBox(px - 0.55, py - 0.02, bz + 0.26, 1.75, 0.13, 0.02, colIvory, { groundY: py });
    addArrowRelief(mbP, px + 1.15, py - 0.12, bz + 0.26, "right", 0.78, colIvory, { groundY: py });
    for (const lx of [-1.1, 1.1]) {
      mbS.addBox(px + lx, py + 0.86, bz + 0.42, 0.48, 0.08, 0.24, colSteelDark, { groundY: py + 0.7 });
      mbO.addBox(px + lx, py + 0.81, bz + 0.42, 0.36, 0.03, 0.16, colAmber, { groundY: py + 0.7, aoStrength: 0.02 });
    }

    const hx = bx + 6.18;
    mbS.addBox(hx, 5.22, bz + 0.06, 0.46, 0.52, 0.38, colSteelDark, { groundY: 4.9 });
    mbO.addCylinder(hx, 5.10, bz + 0.26, 0.14, 0.14, 0.08, 16, colOrange, { groundY: 5.0, aoStrength: 0.02 });
    addUprightRing(mbS, hx, 5.22, bz + 0.28, 0.14, 0.185, 0.14, 20, colBronze, { groundY: 5.0 });

    mbP.addBox(bx + 0.62, 3.36, bz, 0.96, 0.24, 0.05, colJade, { groundY: 3.2 });
    mbP.addBox(bx + 0.62, 3.36, bz + 0.03, 0.72, 0.08, 0.02, colIvory, { groundY: 3.2 });
    mbS.addTube([[bx + 0.20, 3.12, bz], [bx + 0.40, 3.26, bz], [bx + 0.78, 3.26, bz]], 0.015, 6, colBronze, { groundY: 3.1 });
    mbP.addBox(bx, 3.08, bz + 0.62, 0.05, 0.24, 0.96, colTerra, { groundY: 3.0 });
    mbP.addBox(bx + 0.03, 3.08, bz + 0.62, 0.02, 0.08, 0.72, colIvory, { groundY: 3.0 });

    nodeMap.set("Module_B_Corner_Or_Variant", scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_C_Secondary_Fixture (5 Detailed Roadside Signs & Solar Amber Crosswalk Beacon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const poolConc = createPrimPool(grp, matConcrete, "p47_c_bases");
    const poolSt = createPrimPool(grp, matSteel, "p47_c_posts");
    const poolSg = createPrimPool(grp, matSignEnamel, "p47_c_faces");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_c_amber_solar");

    const mbC = poolConc.get(1800);
    const mbS = poolSt.get(6000);
    const mbP = poolSg.get(4500);
    const mbO = poolOl.get(2500);

    const rz = 1.5;

    // C1: True upright extruded octagonal ALTO stop sign (X = 4.4)
    {
      const x = 4.4;
      mbC.addLathe(x, 0.0, rz, [[0.28, 0], [0.26, 0.14], [0.21, 0.26], [0.0, 0.26]], 16, colSand, { groundY: 0.0 });
      addBoltRing(mbS, x, 0.26, rz, 0.13, 4, 0.018, 0.038, colSteelDark, { groundY: 0.25 });
      mbS.addCylinder(x, 0.26, rz, 0.048, 0.042, 2.58, 16, colSteelLight, { groundY: 0.26, rings: 2 });
      addUprightPrism(mbP, x, 2.94, rz + 0.055, 0.48, 0.045, 8, Math.PI / 8, colTerraRed, { groundY: 2.5 });
      addUprightRing(mbP, x, 2.94, rz + 0.082, 0.405, 0.455, 0.018, 8, colIvory, { groundY: 2.5 });
      for (const ox of [-0.18, -0.06, 0.06, 0.18]) {
        mbP.addBox(x + ox, 2.94, rz + 0.095, 0.062, 0.22, 0.022, colIvory, { groundY: 2.8 });
      }
      mbS.addBox(x, 2.94, rz - 0.02, 0.11, 0.56, 0.06, colSteelDark, { groundY: 2.6 });
    }

    // C2: Beveled diamond warm-amber preventive warning sign (X = 5.9)
    {
      const x = 5.9;
      mbC.addLathe(x, 0.0, rz, [[0.28, 0], [0.26, 0.14], [0.21, 0.26], [0.0, 0.26]], 16, colSand, { groundY: 0.0 });
      addBoltRing(mbS, x, 0.26, rz, 0.13, 4, 0.018, 0.038, colSteelDark, { groundY: 0.25 });
      mbS.addCylinder(x, 0.26, rz, 0.048, 0.042, 2.60, 16, colSteelLight, { groundY: 0.26, rings: 2 });
      addUprightPrism(mbP, x, 2.86, rz + 0.05, 0.56, 0.045, 4, 0.0, colAmber, { groundY: 2.4 });
      addUprightRing(mbP, x, 2.86, rz + 0.078, 0.44, 0.51, 0.02, 4, colSteelDark, { groundY: 2.4 });
      addArrowRelief(mbS, x, 2.86, rz + 0.095, "right", 0.55, colSteelDark, { groundY: 2.6 });
    }

    // C3: High-segment upright circular speed/regulatory sign (X = 7.4)
    {
      const x = 7.4;
      mbC.addLathe(x, 0.0, rz, [[0.28, 0], [0.26, 0.14], [0.21, 0.26], [0.0, 0.26]], 16, colSand, { groundY: 0.0 });
      addBoltRing(mbS, x, 0.26, rz, 0.13, 4, 0.018, 0.038, colSteelDark, { groundY: 0.25 });
      mbS.addCylinder(x, 0.26, rz, 0.048, 0.042, 2.52, 16, colSteelLight, { groundY: 0.26, rings: 2 });
      addUprightPrism(mbP, x, 2.84, rz + 0.05, 0.46, 0.045, 32, 0.0, colIvory, { groundY: 2.4 });
      addUprightRing(mbP, x, 2.84, rz + 0.078, 0.36, 0.46, 0.024, 32, colTerraRed, { groundY: 2.4 });
      mbP.addBox(x - 0.12, 2.84, rz + 0.092, 0.14, 0.28, 0.025, colSteelDark, { groundY: 2.8 });
      mbP.addBox(x + 0.12, 2.84, rz + 0.092, 0.14, 0.28, 0.025, colSteelDark, { groundY: 2.8 });
    }

    // C4: Slender Zapopan pedestrian directional totem (X = 8.9)
    {
      const x = 8.9;
      mbC.addLathe(x, 0.0, rz, [[0.36, 0], [0.34, 0.14], [0.28, 0.30], [0.0, 0.30]], 20, colSand, { groundY: 0.0 });
      mbS.addCylinder(x, 0.30, rz, 0.09, 0.075, 3.25, 20, colSteelDark, { flutes: 8, fluteDepth: 0.06, groundY: 0.3 });
      mbP.addLathe(x, 3.55, rz, [[0.10, 0], [0.135, 0.08], [0.09, 0.18], [0.05, 0.28], [0.0, 0.38]], 20, colTerra, { groundY: 3.5 });
      const dirs = [
        [0.44, 0, 3.24, 0.88, 0.22, 0.045, colJade],
        [-0.44, 0, 2.94, 0.88, 0.22, 0.045, colJadeBright],
        [0, 0.44, 2.64, 0.045, 0.22, 0.88, colTerra],
        [0, -0.44, 2.34, 0.045, 0.22, 0.88, colJade],
      ];
      for (const [ox, oz, sy, sx, sh, sd, c] of dirs) {
        mbP.addBox(x + ox, sy, rz + oz, sx, sh, sd, c, { groundY: sy - 0.1 });
        mbP.addBox(x + ox, sy, rz + oz + (sd > sx ? 0 : 0.032), sx > sd ? sx * 0.72 : 0.02, 0.065, sd > sx ? sd * 0.72 : 0.02, colIvory, { groundY: sy });
      }
    }

    // C5: Solar-powered amber school-zone / crosswalk beacon pole (X = 10.2)
    {
      const x = 10.2;
      mbC.addLathe(x, 0.0, rz, [[0.34, 0], [0.30, 0.14], [0.25, 0.28], [0.0, 0.28]], 18, colSand, { groundY: 0.0 });
      addBoltRing(mbS, x, 0.28, rz, 0.16, 6, 0.020, 0.042, colSteelLight, { groundY: 0.28 });
      mbS.addCylinder(x, 0.28, rz, 0.078, 0.068, 3.65, 18, colSteelDark, { groundY: 0.28, rings: 2 });
      mbS.addBox(x, 2.05, rz + 0.18, 0.34, 0.44, 0.24, colGrey, { groundY: 1.8 });
      mbO.addBox(x, 1.15, rz + 0.14, 0.16, 0.28, 0.10, colAmber, { groundY: 1.0, aoStrength: 0.03 });
      mbS.addCylinder(x, 1.12, rz + 0.20, 0.045, 0.04, 0.04, 14, colOrange, { groundY: 1.0 });
      for (const ly of [2.95, 3.45]) {
        mbS.addBox(x, ly, rz + 0.16, 0.38, 0.38, 0.24, colSteelDark, { groundY: ly - 0.2 });
        addUprightPrism(mbO, x, ly, rz + 0.295, 0.125, 0.04, 20, 0.0, ly > 3.2 ? colOrange : colAmber, { groundY: ly, aoStrength: 0.02 });
        addUprightRing(mbS, x, ly, rz + 0.31, 0.125, 0.162, 0.11, 20, colSteelDark, { groundY: ly });
      }
      mbS.addBox(x, 4.02, rz + 0.04, 0.72, 0.05, 0.56, colSteelDark, { groundY: 3.9 });
      for (let cell = -2; cell <= 2; cell++) {
        mbO.addBox(x + cell * 0.13, 4.06, rz + 0.04, 0.10, 0.026, 0.46, colBronze, { groundY: 3.9, aoStrength: 0.05 });
      }
    }

    nodeMap.set("Module_C_Secondary_Fixture", scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_D_Canopy_Or_Cover (Dense Arched Transit/Map Canopy Kiosk + Corrugated Rain-Hood Rack)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const poolConc = createPrimPool(grp, matConcrete, "p47_d_plinth");
    const poolSt = createPrimPool(grp, matSteel, "p47_d_frame_hoods");
    const poolBz = createPrimPool(grp, matBronze, "p47_d_canopy_ribs");
    const poolGl = createPrimPool(grp, matWarmGlass, "p47_d_vitrine_glass");
    const poolSg = createPrimPool(grp, matSignEnamel, "p47_d_map_panel");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_d_backlight");

    const mbC = poolConc.get(400);
    const mbS = poolSt.get(4500);
    const mbB = poolBz.get(2500);
    const mbG = poolGl.get(400);
    const mbP = poolSg.get(1600);
    const mbO = poolOl.get(1200);

    const kx = -0.6;
    const kz = 5.4;
    mbC.addBox(kx, 0.08, kz, 3.3, 0.16, 1.9, colSand, { groundY: 0.0 });
    for (const ox of [-1.25, 1.25]) {
      mbS.addCylinder(kx + ox, 0.16, kz - 0.52, 0.085, 0.075, 2.72, 16, colSteelDark, { groundY: 0.16 });
      mbS.addCylinder(kx + ox, 0.16, kz + 0.52, 0.085, 0.075, 2.72, 16, colSteelDark, { groundY: 0.16 });
      mbG.addBox(kx + ox, 1.48, kz, 0.05, 2.25, 0.96, colAmber, { groundY: 0.3 });
    }
    mbS.addBox(kx, 1.56, kz - 0.08, 1.95, 2.25, 0.24, colSteelDark, { groundY: 0.4 });
    mbP.addBox(kx, 1.62, kz + 0.06, 1.72, 1.88, 0.04, colJade, { groundY: 0.6 });
    mbP.addBox(kx, 1.62, kz + 0.09, 1.58, 1.72, 0.02, colIvory, { groundY: 0.6 });
    for (let g = -4; g <= 4; g++) {
      mbP.addBox(kx, 1.62 + g * 0.16, kz + 0.105, 1.38, 0.028, 0.016, g === 0 ? colOrange : colGrey, { groundY: 0.8 });
      mbP.addBox(kx + g * 0.15, 1.62, kz + 0.105, 0.028, 1.42, 0.016, g === 0 ? colJade : colSand, { groundY: 0.8 });
    }
    mbO.addBox(kx, 2.58, kz + 0.09, 1.58, 0.12, 0.03, colAmber, { groundY: 2.4, aoStrength: 0.02 });
    mbG.addBox(kx, 1.62, kz + 0.13, 1.68, 1.84, 0.03, colAmber, { groundY: 0.6 });

    // Dense curved ribbed bronze/jade parametric canopy vault roof
    addParametricPatch(
      poolBz,
      44,
      20,
      (u, v) => {
        const x = kx - 1.85 + u * 3.70;
        const z = kz - 1.05 + v * 2.10;
        const arch = 0.56 * Math.sin(v * Math.PI);
        const rib = 0.038 * Math.abs(Math.sin(u * Math.PI * 14));
        return [x, 2.86 + arch + rib, z];
      },
      (u) => (Math.floor(u * 28) % 2 === 0 ? colJade : colBronze),
      { groundY: 2.8, uvScaleU: 4, uvScaleV: 2 }
    );
    // Transverse curved structural ribs beneath canopy
    for (let r = 0; r < 5; r++) {
      const rx = kx - 1.56 + r * 0.78;
      const pts = [];
      for (let k = 0; k <= 12; k++) {
        const v = k / 12;
        pts.push([rx, 2.82 + 0.54 * Math.sin(v * Math.PI), kz - 1.0 + v * 2.0]);
      }
      mbB.addTube(pts, 0.028, 8, colSteelDark, { groundY: 2.8 });
    }
    mbS.addBox(kx, 2.84, kz + 1.06, 3.72, 0.10, 0.10, colSteelDark, { groundY: 2.8 });
    mbS.addBox(kx, 2.84, kz - 1.06, 3.72, 0.10, 0.10, colSteelDark, { groundY: 2.8 });
    mbB.addTube([[kx - 1.78, 2.82, kz - 1.02], [kx - 1.78, 1.50, kz - 0.85], [kx - 1.78, 0.18, kz - 0.85]], 0.032, 10, colBronze, { groundY: 0.16 });
    mbB.addTube([[kx + 1.78, 2.82, kz - 1.02], [kx + 1.78, 1.50, kz - 0.85], [kx + 1.78, 0.18, kz - 0.85]], 0.032, 10, colBronze, { groundY: 0.16 });

    // Rack displaying 3 sinusoidal corrugated aluminum sign rain-hoods / glare visors
    const rx = 2.45;
    mbS.addBox(rx, 0.12, kz, 1.65, 0.16, 1.15, colGrey, { groundY: 0.0 });
    for (const ox of [-0.68, 0.68]) {
      mbS.addBox(rx + ox, 0.72, kz - 0.45, 0.07, 1.18, 0.07, colSteelDark, { groundY: 0.2 });
      mbS.addBox(rx + ox, 0.72, kz + 0.45, 0.07, 1.18, 0.07, colSteelDark, { groundY: 0.2 });
    }
    for (let h = 0; h < 3; h++) {
      const hy = 0.42 + h * 0.34;
      addParametricPatch(
        poolSt,
        32,
        10,
        (u, v) => [rx - 0.72 + u * 1.44, hy + 0.035 * Math.sin(u * Math.PI * 14), kz - 0.44 + v * 0.88],
        h === 1 ? colTerra : colSteelLight,
        { groundY: hy, uvScaleU: 2, uvScaleV: 1 }
      );
    }

    nodeMap.set("Module_D_Canopy_Or_Cover", scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_E_Signage_Or_Details (Iconic Guadalajara Street-Name Plaques Showcase)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const poolConc = createPrimPool(grp, matConcrete, "p47_e_plinths");
    const poolIron = createPrimPool(grp, matSteel, "p47_e_ironwork");
    const poolCer = createPrimPool(grp, matCeramic, "p47_e_ceramic_plaques");
    const poolSg = createPrimPool(grp, matSignEnamel, "p47_e_enamel_blades");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_e_amber_digits");

    const mbC = poolConc.get(1200);
    const mbI = poolIron.get(7000);
    const mbCr = poolCer.get(3000);
    const mbP = poolSg.get(2500);
    const mbO = poolOl.get(1200);

    const fz = 5.4;

    // E1: Colonial ceramic/terracotta street plaque on scrolled wrought-iron easel (X = -9.6)
    {
      const x = -9.6;
      mbC.addBox(x, 0.10, fz, 1.45, 0.20, 0.90, colSand, { groundY: 0.0 });
      for (const ox of [-0.52, 0.52]) {
        mbI.addCylinder(x + ox, 0.20, fz - 0.12, 0.036, 0.032, 2.08, 12, colSteelDark, { groundY: 0.2 });
        mbI.addLathe(x + ox, 2.28, fz - 0.12, [[0.045, 0], [0.06, 0.06], [0.02, 0.14], [0.0, 0.18]], 12, colBronze, { groundY: 2.2 });
        mbI.addTube([[x + ox, 1.72, fz - 0.12], [x + ox, 1.98, fz + 0.16], [x + ox, 2.22, fz - 0.12]], 0.020, 8, colBronze, { groundY: 1.7 });
      }
      mbI.addBox(x, 1.72, fz - 0.06, 1.24, 0.78, 0.08, colSteelDark, { groundY: 1.3 });
      mbCr.addBox(x, 1.72, fz + 0.0, 1.12, 0.66, 0.05, colTerra, { groundY: 1.4 });
      mbCr.addBox(x, 1.72, fz + 0.032, 0.98, 0.52, 0.02, colIvory, { groundY: 1.4 });
      mbCr.addBox(x, 1.82, fz + 0.048, 0.76, 0.10, 0.016, colJade, { groundY: 1.7 });
      mbCr.addBox(x, 1.64, fz + 0.048, 0.58, 0.07, 0.016, colTerraRed, { groundY: 1.5 });
      for (const [rx, ry] of [[-0.44, 1.94], [0, 1.94], [0.44, 1.94], [-0.44, 1.50], [0, 1.50], [0.44, 1.50]]) {
        mbI.addSphere(x + rx, ry, fz + 0.046, 0.028, 0.028, 0.022, 8, 8, colBronze, { groundY: ry });
      }
    }

    // E2: Ornate 4-way cast-iron fluted Guadalajara street-blade column (X = -7.6)
    {
      const x = -7.6;
      mbC.addLathe(x, 0.0, fz, [[0.36, 0], [0.34, 0.14], [0.28, 0.28], [0.0, 0.28]], 20, colSand, { groundY: 0.0 });
      mbI.addLathe(x, 0.28, fz, [[0.20, 0], [0.18, 0.22], [0.12, 0.54], [0.10, 0.80]], 20, colSteelDark, { groundY: 0.28 });
      mbI.addCylinder(x, 1.08, fz, 0.078, 0.064, 2.28, 20, colSteelDark, { flutes: 10, fluteDepth: 0.08, groundY: 1.08 });
      mbI.addLathe(x, 3.36, fz, [[0.09, 0], [0.12, 0.08], [0.07, 0.20], [0.0, 0.32]], 20, colBronze, { groundY: 3.3 });
      const blades = [
        [0.48, 0, 3.12, 0.94, 0.24, 0.05, colJade],
        [-0.48, 0, 3.12, 0.94, 0.24, 0.05, colJadeBright],
        [0, 0.48, 2.82, 0.05, 0.24, 0.94, colJade],
        [0, -0.48, 2.82, 0.05, 0.24, 0.94, colJadeBright],
      ];
      for (const [ox, oz, by, w, h, d, col] of blades) {
        mbP.addBox(x + ox, by, fz + oz, w, h, d, col, { groundY: by - 0.1 });
        mbP.addBox(x + ox, by + 0.02, fz + oz + (d > w ? 0 : 0.03), w > d ? w * 0.72 : 0.02, 0.07, d > w ? d * 0.72 : 0.02, colIvory, { groundY: by });
        mbO.addBox(x + ox, by - 0.07, fz + oz + (d > w ? 0 : 0.03), w > d ? w * 0.45 : 0.02, 0.03, d > w ? d * 0.45 : 0.02, colAmber, { groundY: by, aoStrength: 0.02 });
      }
      for (const sx of [-1, 1]) {
        mbI.addTube([[x + sx * 0.08, 2.82, fz], [x + sx * 0.26, 2.98, fz], [x + sx * 0.50, 3.00, fz]], 0.014, 6, colBronze, { groundY: 2.8 });
      }
    }

    // E3: Modern Zapopan/Real Vallarta cantilevered corner totem (X = -5.7)
    {
      const x = -5.7;
      mbC.addBox(x, 0.12, fz, 0.88, 0.24, 0.62, colSand, { groundY: 0.0 });
      mbI.addBox(x, 1.38, fz, 0.36, 2.28, 0.22, colSteelDark, { groundY: 0.24 });
      for (let rib = 0; rib < 6; rib++) {
        mbI.addBox(x - 0.14, 0.6 + rib * 0.34, fz - 0.12, 0.08, 0.04, 0.06, colBronze, { groundY: 0.5 });
      }
      mbP.addBox(x + 0.22, 1.72, fz + 0.04, 0.62, 1.18, 0.08, colJade, { groundY: 1.1 });
      mbP.addBox(x + 0.22, 1.98, fz + 0.09, 0.46, 0.14, 0.02, colIvory, { groundY: 1.8 });
      mbP.addBox(x + 0.22, 1.66, fz + 0.09, 0.38, 0.10, 0.02, colIvory, { groundY: 1.5 });
      mbO.addBox(x + 0.22, 1.32, fz + 0.09, 0.42, 0.22, 0.03, colOrange, { groundY: 1.2, aoStrength: 0.02 });
      mbI.addBox(x, 2.54, fz, 0.44, 0.08, 0.28, colBronze, { groundY: 2.5 });
    }

    // E4: 4-Profile interchangeable plaque sample stand with distinct geometric silhouettes (X = -4.2)
    {
      const x = -4.2;
      mbC.addBox(x, 0.09, fz, 1.32, 0.18, 0.72, colGrey, { groundY: 0.0 });
      mbI.addBox(x - 0.56, 0.96, fz, 0.06, 1.60, 0.06, colSteelDark, { groundY: 0.2 });
      mbI.addBox(x + 0.56, 0.96, fz, 0.06, 1.60, 0.06, colSteelDark, { groundY: 0.2 });
      mbI.addBox(x, 1.58, fz, 1.20, 0.06, 0.06, colSteelDark, { groundY: 1.5 });
      mbI.addBox(x, 0.88, fz, 1.20, 0.06, 0.06, colSteelDark, { groundY: 0.8 });
      addUprightPrism(mbCr, x - 0.28, 1.26, fz + 0.05, 0.22, 0.04, 8, Math.PI / 8, colJade, { groundY: 1.1 });
      addUprightPrism(mbCr, x + 0.28, 1.26, fz + 0.05, 0.22, 0.04, 24, 0.0, colTerra, { groundY: 1.1 });
      addUprightPrism(mbCr, x - 0.28, 0.58, fz + 0.05, 0.22, 0.04, 4, 0.0, colAmber, { groundY: 0.4 });
      mbCr.addBox(x + 0.28, 0.58, fz + 0.05, 0.44, 0.30, 0.04, colIvory, { groundY: 0.4 });
    }

    nodeMap.set("Module_E_Signage_Or_Details", scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Module_F_Curb_Or_Base_Plinth (Y=0.000 grid slab + 0.16m curbs, 90-deg ADA pad, J-bolt footings, Jersey barrier)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const poolConc = createPrimPool(grp, matConcrete, "p47_f_curbs_footings");
    const poolSt = createPrimPool(grp, matSteel, "p47_f_jbolts");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_f_vialetas_ada");

    const mbC = poolConc.get(4500);
    const mbS = poolSt.get(3000);
    const mbO = poolOl.get(4000);

    // Clean Y = 0.0000 reference layout grid pad spanning 23.6m x 15.6m (strictly within 24x16m!)
    mbC.addBox(0.0, SLAB_Y * 0.5, 0.0, 23.6, SLAB_Y, 15.6, colSand, { groundY: 0.0, uvScale: 0.25 });
    for (const gx of [-11.4, -3.2, 3.6, 11.4]) {
      mbS.addBox(gx, SLAB_Y + 0.003, 0.0, 0.06, 0.006, 15.2, colGrey, { groundY: SLAB_Y, aoStrength: 0.10 });
    }
    for (const gz of [-7.4, -0.8, 3.4, 7.4]) {
      mbS.addBox(0.0, SLAB_Y + 0.003, gz, 23.2, 0.006, 0.06, colGrey, { groundY: SLAB_Y, aoStrength: 0.10 });
    }

    // Two 0.16m beveled concrete banqueta curbs with expansion joints & amber vialetas
    for (let i = 0; i < 2; i++) {
      const cx = 5.6 + i * 2.2;
      const cz = 4.65;
      mbC.addBox(cx, 0.08, cz, 1.92, 0.16, 0.68, colSand, { groundY: 0.0 });
      mbC.addBox(cx, 0.14, cz + 0.34, 1.92, 0.06, 0.12, colGrey, { groundY: 0.08 });
      mbO.addBox(cx - 0.55, 0.165, cz + 0.22, 0.16, 0.025, 0.08, colAmber, { groundY: 0.14, aoStrength: 0.03 });
      mbO.addBox(cx + 0.55, 0.165, cz + 0.22, 0.16, 0.025, 0.08, colOrange, { groundY: 0.14, aoStrength: 0.03 });
    }

    // Radiused 90-deg corner curb block with dense 7x7 truncated tactile amber domes
    mbC.addLathe(9.8, 0.0, 4.95, [[0.0, 0.0], [0.95, 0.0], [0.95, 0.11], [0.85, 0.16], [0.0, 0.16]], 28, colSand, { groundY: 0.0 });
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = -3; iz <= 3; iz++) {
        mbO.addCylinder(9.8 + ix * 0.14, 0.16, 4.95 + iz * 0.14, 0.032, 0.020, 0.020, 10, (ix + iz) % 2 === 0 ? colAmber : colOrange, { groundY: 0.14, capBottom: false });
      }
    }

    // Two chamfered octagonal concrete gantry anchor footings with 8 threaded J-bolts each
    for (let i = 0; i < 2; i++) {
      const fx = 5.4 + i * 2.0;
      const fz = 6.2;
      mbC.addLathe(fx, 0.0, fz, [[0.72, 0.0], [0.68, 0.10], [0.56, 0.52], [0.52, 0.62], [0.0, 0.62]], 20, colSand, { groundY: 0.0 });
      mbS.addBox(fx, 0.64, fz, 0.72, 0.06, 0.72, colSteelDark, { groundY: 0.6 });
      addBoltRing(mbS, fx, 0.67, fz, 0.28, 8, 0.026, 0.15, colBronze, { groundY: 0.62 });
    }

    // Parametric Jersey median barrier segment with reflective amber delineators
    addParametricPatch(
      poolConc,
      16,
      8,
      (u, v) => {
        const x = 8.6 + u * 2.2;
        const prof = [
          [0.0, -0.32], [0.22, -0.32], [0.42, -0.18], [0.96, -0.10],
          [0.98, 0.0], [0.96, 0.10], [0.42, 0.18], [0.22, 0.32], [0.0, 0.32],
        ];
        const idx = Math.round(v * (prof.length - 1));
        return [x, prof[idx][0], 6.35 + prof[idx][1]];
      },
      colSand,
      { groundY: 0.0, uvScaleU: 2, uvScaleV: 1 }
    );
    for (const dx of [-0.72, -0.36, 0.0, 0.36, 0.72]) {
      mbO.addBox(9.7 + dx, 1.03, 6.35, 0.14, 0.10, 0.05, colOrange, { groundY: 0.96, aoStrength: 0.02 });
    }

    nodeMap.set("Module_F_Curb_Or_Base_Plinth", scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware (Delineators, clamps, finned floodlights, vialetas, finials, impact guards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const poolConc = createPrimPool(grp, matConcrete, "p47_g_tray_pad");
    const poolSt = createPrimPool(grp, matSteel, "p47_g_clamps_guards");
    const poolBz = createPrimPool(grp, matBronze, "p47_g_finials_floods");
    const poolOl = createPrimPool(grp, matWarmOled, "p47_g_reflectors_leds");

    const mbC = poolConc.get(400);
    const mbS = poolSt.get(7000);
    const mbB = poolBz.get(4500);
    const mbO = poolOl.get(3000);

    const cx = 0.3;
    const cz = 1.5;
    mbC.addBox(cx, 0.08, cz, 4.2, 0.16, 2.4, colSand, { groundY: 0.0 });

    // 4 flexible amber delineator posts with accordion spring collars & bolted flanges
    for (let i = 0; i < 4; i++) {
      const dx = cx - 1.5 + i * 1.0;
      const dz = cz - 0.78;
      mbS.addCylinder(dx, 0.16, dz, 0.145, 0.125, 0.05, 16, colSteelDark, { groundY: 0.16 });
      addBoltRing(mbS, dx, 0.21, dz, 0.105, 4, 0.012, 0.025, colSteelLight, { groundY: 0.2 });
      mbO.addLathe(dx, 0.21, dz, [[0.06, 0], [0.048, 0.04], [0.062, 0.08], [0.048, 0.12], [0.052, 0.90], [0.0, 0.90]], 16, colOrange, { groundY: 0.2 });
      mbO.addCylinder(dx, 0.80, dz, 0.056, 0.056, 0.08, 16, colAmber, { groundY: 0.8, aoStrength: 0.02 });
      mbO.addCylinder(dx, 0.94, dz, 0.055, 0.055, 0.08, 16, colIvory, { groundY: 0.9, aoStrength: 0.02 });
    }

    // Steel display rail holding 8 cast-iron/bronze split-collar U-clamps
    mbS.addBox(cx, 0.62, cz - 0.08, 3.6, 0.06, 0.06, colSteelDark, { groundY: 0.5 });
    for (const sx of [-1.65, 1.65]) {
      mbS.addBox(cx + sx, 0.38, cz - 0.08, 0.08, 0.46, 0.28, colGrey, { groundY: 0.16 });
    }
    for (let i = 0; i < 8; i++) {
      const ux = cx - 1.47 + i * 0.42;
      mbS.addRing(ux, 0.68, cz - 0.08, 0.075, 0.125, 0.14, 20, i % 2 === 0 ? colSteelLight : colBronze, { groundY: 0.6 });
      mbS.addBox(ux - 0.13, 0.75, cz - 0.08, 0.05, 0.06, 0.12, colSteelDark, { groundY: 0.65 });
      mbS.addBox(ux + 0.13, 0.75, cz - 0.08, 0.05, 0.06, 0.12, colSteelDark, { groundY: 0.65 });
    }

    // 4 finned warm-amber OLED sign-wash floodlights (5 cooling fins each + reflector bezel)
    for (let i = 0; i < 4; i++) {
      const fx = cx - 1.35 + i * 0.90;
      const fz = cz + 0.46;
      mbB.addBox(fx, 0.24, fz, 0.38, 0.14, 0.26, colSteelDark, { groundY: 0.16 });
      for (let f = -2; f <= 2; f++) {
        mbB.addBox(fx + f * 0.065, 0.34, fz, 0.025, 0.065, 0.24, colBronze, { groundY: 0.25 });
      }
      mbO.addBox(fx, 0.24, fz + 0.14, 0.30, 0.10, 0.03, colAmber, { groundY: 0.2, aoStrength: 0.02 });
    }

    // 10 prismatic roadway cat's-eye reflectors ("Vialetas") & speed-bump boyas
    for (let i = 0; i < 10; i++) {
      const vx = cx - 1.71 + i * 0.38;
      const vz = cz + 0.94;
      if (i % 2 === 0) {
        mbS.addBox(vx, 0.185, vz, 0.18, 0.05, 0.14, colGrey, { groundY: 0.16 });
        mbO.addBox(vx, 0.20, vz + 0.06, 0.14, 0.03, 0.03, colOrange, { groundY: 0.18, aoStrength: 0.02 });
      } else {
        mbS.addSphere(vx, 0.16, vz, 0.09, 0.048, 0.09, 10, 14, colBronze, { groundY: 0.16 });
      }
    }

    // 2 ornate 26-seg lathe-turned bronze finials + 2 pipe-loop impact guards
    for (const sx of [-1, 1]) {
      const fx = cx + sx * 1.75;
      mbB.addLathe(fx, 0.16, cz + 0.48, [[0.14, 0], [0.16, 0.07], [0.10, 0.15], [0.125, 0.26], [0.08, 0.38], [0.04, 0.50], [0.0, 0.58]], 26, colBronze, { groundY: 0.16 });
      const hx = cx + sx * 1.72;
      mbS.addTube([[hx - 0.24, 0.16, cz - 0.2], [hx - 0.24, 0.96, cz - 0.2], [hx + 0.24, 0.96, cz - 0.2], [hx + 0.24, 0.16, cz - 0.2]], 0.038, 14, colOrange, { groundY: 0.16 });
    }

    nodeMap.set("Module_G_Accent_Hardware", scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = nonRootRequired.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootRequired],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP47();
