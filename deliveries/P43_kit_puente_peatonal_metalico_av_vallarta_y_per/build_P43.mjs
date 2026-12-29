#!/usr/bin/env node
/**
 * Wave-8 Props Kitbash Builder: P43
 * Kit Puente Peatonal Metalico Av Vallarta y Periferico (Guadalajara)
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
const SHARD_ID = "P43";
const BUILDER_NAME = "build_P43.mjs";
const AUTHOR_ALIAS = "agyr";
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
    const ivP = Math.max(0, iv - 1);
    const ivN = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuP = Math.max(0, iu - 1);
      const iuN = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuP];
      const pu1 = gridPts[iv * (nu + 1) + iuN];
      const pv0 = gridPts[ivP * (nu + 1) + iu];
      const pv1 = gridPts[ivN * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.8));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV,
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
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function addBeveledSlab(pool, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const mb = pool.get(96);
  const bx = Math.min(bevel, sx * 0.25);
  const bz = Math.min(bevel, sz * 0.25);
  const bh = Math.min(bevel * 0.8, sy * 0.45);
  const yTop = y0 + sy;
  const yMid = yTop - bh;
  const hx = sx * 0.5, hz = sz * 0.5;
  const ix = hx - bx, iz = hz - bz;

  mb.addBox(cx, y0 + (yMid - y0) * 0.5, cz, sx, yMid - y0, sz, rgba, opts);
  mb.addFlatQuad([cx - ix, yTop, cz + iz], [cx + ix, yTop, cz + iz], [cx + ix, yTop, cz - iz], [cx - ix, yTop, cz - iz], shadeColor(rgba, 1.03), opts);
  const bCol = shadeColor(rgba, 0.95);
  mb.addFlatQuad([cx - hx, yMid, cz + hz], [cx + hx, yMid, cz + hz], [cx + ix, yTop, cz + iz], [cx - ix, yTop, cz + iz], bCol, opts);
  mb.addFlatQuad([cx + hx, yMid, cz - hz], [cx - hx, yMid, cz - hz], [cx - ix, yTop, cz - iz], [cx + ix, yTop, cz - iz], bCol, opts);
  mb.addFlatQuad([cx + hx, yMid, cz + hz], [cx + hx, yMid, cz - hz], [cx + ix, yTop, cz - iz], [cx + ix, yTop, cz + iz], bCol, opts);
  mb.addFlatQuad([cx - hx, yMid, cz - hz], [cx - hx, yMid, cz + hz], [cx - ix, yTop, cz + iz], [cx - ix, yTop, cz - iz], bCol, opts);
}

function addOrientedBeam(pool, p0, p1, halfW, halfH, rgba, opts = {}) {
  const mb = pool.get(32);
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) return;
  const dir = [dx / len, dy / len, dz / len];
  const ref = Math.abs(dir[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const side = norm3(...cross3(dir[0], dir[1], dir[2], ref[0], ref[1], ref[2]));
  const up = norm3(...cross3(side[0], side[1], side[2], dir[0], dir[1], dir[2]));

  const pt = (p, s, u) => [
    p[0] + side[0] * s * halfW + up[0] * u * halfH,
    p[1] + side[1] * s * halfW + up[1] * u * halfH,
    p[2] + side[2] * s * halfW + up[2] * u * halfH,
  ];
  const a0 = pt(p0, -1, -1), a1 = pt(p0, 1, -1), a2 = pt(p0, 1, 1), a3 = pt(p0, -1, 1);
  const b0 = pt(p1, -1, -1), b1 = pt(p1, 1, -1), b2 = pt(p1, 1, 1), b3 = pt(p1, -1, 1);
  mb.addFlatQuad(a0, b0, b1, a1, shadeColor(rgba, 0.90), opts);
  mb.addFlatQuad(a1, b1, b2, a2, shadeColor(rgba, 0.98), opts);
  mb.addFlatQuad(a2, b2, b3, a3, shadeColor(rgba, 1.04), opts);
  mb.addFlatQuad(a3, b3, b0, a0, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(a3, a0, a1, a2, shadeColor(rgba, 0.88), opts);
  mb.addFlatQuad(b0, b3, b2, b1, shadeColor(rgba, 0.88), opts);
}

function addHColumn(pool, cx, y0, cz, height, size, colSteel, opts = {}) {
  const mb = pool.get(80);
  const flangeT = size * 0.16;
  const webT = size * 0.14;
  mb.addBox(cx, y0 + height * 0.5, cz, size, height, webT, colSteel, opts);
  mb.addBox(cx, y0 + height * 0.5, cz - (size - flangeT) * 0.5, size, height, flangeT, shadeColor(colSteel, 1.03), opts);
  mb.addBox(cx, y0 + height * 0.5, cz + (size - flangeT) * 0.5, size, height, flangeT, shadeColor(colSteel, 1.03), opts);
}

function addBoltCluster(pool, cx, cy, cz, normalAxis, spreadU, spreadV, colBolt, radius = 0.018) {
  const mb = pool.get(160);
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const u = su * spreadU;
      const v = sv * spreadV;
      if (normalAxis === "z") {
        mb.addBox(cx + u, cy + v, cz, radius * 2, radius * 2, radius * 1.4, colBolt, { groundY: 0.0 });
      } else {
        mb.addBox(cx, cy + v, cz + u, radius * 1.4, radius * 2, radius * 2, colBolt, { groundY: 0.0 });
      }
    }
  }
}

function buildP43() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P43_Kit_Puente_Peatonal_Vallarta_Periferico");

  // PBR Materials (Zero-Blue OLED Guadalajara Municipal Steel Palette)
  const matConcrete = scene.addMaterial("Concreto_Plintos_Y_Cubierta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.87,
  });
  const matSteelDark = scene.addMaterial("Acero_Estructural_Grafito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
    doubleSided: true,
  });
  const matSteelGalv = scene.addMaterial("Acero_Galvanizado_Claro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
    doubleSided: true,
  });
  const matGreenPaint = scene.addMaterial("Esmalte_Verde_Municipal_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matCanopy = scene.addMaterial("Lamina_Techumbre_Arqueada", {
    baseColorFactor: [0.92, 0.90, 0.86, 0.94],
    metallicFactor: 0.14,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matBrassSafety = scene.addMaterial("Ocre_Seguridad_Y_Pernos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.34,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Seguridad_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json: ["#DCD6CC","#A69B8D","#524D47","#D8914E","#2D6A4F","#FF6B00"]
  const colLight = hexToLinear("#DCD6CC");
  const colWeath = hexToLinear("#A69B8D");
  const colDark = hexToLinear("#524D47");
  const colOchre = hexToLinear("#D8914E");
  const colGreen = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");

  // Shared Bridge Dimensions (strictly inside 36 x 8.6 x 12 m, base Y=0.000)
  const PLINTH_Y = 0.16;
  const DECK_Y = 5.30;
  const MID_Y = 2.73; // (0.16 + 5.30) * 0.5
  const SOFFIT_Y = 4.96;
  const TRUSS_TOP_Y = 7.35;
  const HALF_Z = 1.92; // main span width = 3.84 m
  const SPAN_X = 8.40; // clear main span X in [-8.4, +8.4] (16.8m, 8 bays of 2.10m)
  const BAY_COUNT = 8;
  const BAY_LEN = (SPAN_X * 2) / BAY_COUNT;
  const UPPER_LAND_W = 2.0; // X in [-10.4, -8.4] and [+8.4, +10.4]
  const FLIGHT_RUN = 4.80; // X in [-15.2, -10.4] and [+10.4, +15.2]
  const MID_LAND_W = 2.0; // X in [-17.2, -15.2] and [+15.2, +17.2]
  const N_STEPS = 16;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Module_F_Curb_Or_Base_Plinth (0.16 m raised beveled concrete pads & pedestals)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const poolC = createPrimPool(grp, matConcrete, "plinth_conc");
    const poolO = createPrimPool(grp, matBrassSafety, "plinth_tactile");

    // West & East tower continuous 0.16 m raised beveled sidewalk plinths
    for (const sx of [-1, 1]) {
      addBeveledSlab(poolC, sx * 13.0, 0.0, 0.0, 9.2, PLINTH_Y, 4.9, 0.06, colWeath, { groundY: 0.0 });
      // Tactile warning dome apron at foot of lower stair flight (X = sx * 10.2, Z in [0.22..1.98])
      const mbO = poolO.get(460);
      const tx = sx * 9.85;
      mbO.addBox(tx, PLINTH_Y + 0.008, 1.10, 0.56, 0.016, 1.76, shadeColor(colOchre, 0.92), { groundY: 0.0 });
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -6; iz <= 6; iz++) {
          mbO.addCylinder(tx + ix * 0.16, PLINTH_Y + 0.016, 1.10 + iz * 0.13, 0.026, 0.017, 0.014, 6, colOrange, { groundY: 0.0 });
        }
      }
      // Chamfered concrete pedestal piers under main H-columns
      for (const px of [sx * 8.40, sx * 10.40, sx * 15.20, sx * 17.05]) {
        for (const sz of [-1.92, 1.92]) {
          addBeveledSlab(poolC, px, PLINTH_Y, sz, 0.68, 0.24, 0.68, 0.05, colLight, { groundY: PLINTH_Y });
        }
      }
      // Expansion joints along plinth top
      const mbC = poolC.get(160);
      for (let j = -2; j <= 2; j++) {
        mbC.addBox(sx * 13.0 + j * 1.65, PLINTH_Y + 0.005, 0.0, 0.035, 0.01, 4.72, colDark, { groundY: 0.0 });
      }
    }

    // North & South modular kitbash staging curb plinth pads (strictly inside Z in [-5.8, +5.8])
    addBeveledSlab(poolC, 0.0, 0.0, -4.45, 13.6, PLINTH_Y, 2.55, 0.06, colWeath, { groundY: 0.0 });
    addBeveledSlab(poolC, 0.0, 0.0, 4.45, 10.4, PLINTH_Y, 2.45, 0.06, colWeath, { groundY: 0.0 });
    for (const sz of [-4.45, 4.45]) {
      const mbC = poolC.get(160);
      for (let j = -3; j <= 3; j++) {
        mbC.addBox(j * 1.65, PLINTH_Y + 0.004, sz, 0.032, 0.008, 2.25, colDark, { groundY: 0.0 });
      }
      // Painted ochre curb nose highlight strips
      poolO.get(80).addBox(0, PLINTH_Y - 0.03, sz + (sz < 0 ? 1.27 : -1.22), sz < 0 ? 13.2 : 10.0, 0.06, 0.04, colOchre, { groundY: 0.0 });
    }

    nodeMap.set("Module_F_Curb_Or_Base_Plinth", scene.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_A_Primary_Asset (Main Steel Pratt/Warren Truss Span & Portal Piers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_A_Primary_Asset");
    const poolDk = createPrimPool(grp, matSteelDark, "span_dark_steel");
    const poolGr = createPrimPool(grp, matGreenPaint, "span_green_steel");
    const poolGl = createPrimPool(grp, matSteelGalv, "span_galv_steel");
    const poolCn = createPrimPool(grp, matConcrete, "span_concrete_deck");

    // Concrete ribbed bridge deck slab (non-slip transverse ribs)
    addParametricPatch(
      poolCn,
      64,
      14,
      (u, v) => {
        const x = -SPAN_X + u * SPAN_X * 2;
        const z = -HALF_Z + 0.14 + v * (HALF_Z * 2 - 0.28);
        const rib = 0.012 * Math.sin(u * Math.PI * 64);
        return [x, DECK_Y + rib, z];
      },
      (_u, v) => (v < 0.08 || v > 0.92 ? colOchre : colLight),
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 2 }
    );
    // Deck structural slab body
    poolCn.get(48).addBox(0, SOFFIT_Y + 0.17, 0, SPAN_X * 2, 0.34, HALF_Z * 2 - 0.16, colWeath, { groundY: 0.0 });

    // Twin longitudinal steel box girders (bottom chord) & top chords (forest green signature!)
    for (const sz of [-HALF_Z, HALF_Z]) {
      poolDk.get(48).addBox(0, SOFFIT_Y + 0.18, sz, SPAN_X * 2 + 0.4, 0.36, 0.24, colDark, { groundY: 0.0 });
      poolGr.get(48).addBox(0, TRUSS_TOP_Y, sz, SPAN_X * 2 + 0.4, 0.24, 0.24, colGreen, { groundY: 0.0 });

      // Truss bays: vertical posts + alternating Warren diagonals
      for (let i = 0; i <= BAY_COUNT; i++) {
        const bx = -SPAN_X + i * BAY_LEN;
        poolDk.get(48).addBox(bx, (SOFFIT_Y + TRUSS_TOP_Y) * 0.5, sz, 0.20, TRUSS_TOP_Y - SOFFIT_Y, 0.20, colDark, { groundY: 0.0 });
        if (i < BAY_COUNT) {
          const x0 = bx;
          const x1 = bx + BAY_LEN;
          const pBot0 = [x0, SOFFIT_Y + 0.28, sz];
          const pBot1 = [x1, SOFFIT_Y + 0.28, sz];
          const pTop0 = [x0, TRUSS_TOP_Y - 0.06, sz];
          const pTop1 = [x1, TRUSS_TOP_Y - 0.06, sz];
          if (i % 2 === 0) {
            addOrientedBeam(poolGr, pBot0, pTop1, 0.075, 0.075, colGreen, { groundY: 0.0 });
            addOrientedBeam(poolGl, pTop0, pBot1, 0.036, 0.036, colLight, { groundY: 0.0 });
          } else {
            addOrientedBeam(poolGr, pTop0, pBot1, 0.075, 0.075, colGreen, { groundY: 0.0 });
            addOrientedBeam(poolGl, pBot0, pTop1, 0.036, 0.036, colLight, { groundY: 0.0 });
          }
        }
      }
    }

    // Transverse floor cross-beams + underside lateral X-bracing + overhead sway cross-braces
    for (let i = 0; i <= BAY_COUNT; i++) {
      const bx = -SPAN_X + i * BAY_LEN;
      poolDk.get(48).addBox(bx, SOFFIT_Y - 0.06, 0, 0.18, 0.24, HALF_Z * 2, colDark, { groundY: 0.0 });
      // Web stiffener ribs along both outer box girders
      for (const sz of [-HALF_Z, HALF_Z]) {
        poolGl.get(48).addBox(bx, SOFFIT_Y + 0.18, sz + Math.sign(sz) * 0.135, 0.065, 0.34, 0.055, colLight, { groundY: 0.0 });
        poolGl.get(48).addBox(bx, TRUSS_TOP_Y, sz + Math.sign(sz) * 0.135, 0.065, 0.22, 0.055, colLight, { groundY: 0.0 });
      }
      // Overhead portal strut tying top chords together
      poolGr.get(48).addBox(bx, TRUSS_TOP_Y + 0.02, 0, 0.16, 0.18, HALF_Z * 2, colGreen, { groundY: 0.0 });
      if (i < BAY_COUNT) {
        const x1 = bx + BAY_LEN;
        addOrientedBeam(poolGl, [bx, SOFFIT_Y - 0.08, -HALF_Z + 0.15], [x1, SOFFIT_Y - 0.08, HALF_Z - 0.15], 0.04, 0.04, colLight, { groundY: 0.0 });
        addOrientedBeam(poolGl, [bx, SOFFIT_Y - 0.08, HALF_Z - 0.15], [x1, SOFFIT_Y - 0.08, -HALF_Z + 0.15], 0.04, 0.04, colLight, { groundY: 0.0 });
        // Upper roof-plane wind sway X-bracing
        addOrientedBeam(poolGl, [bx, TRUSS_TOP_Y + 0.02, -HALF_Z + 0.16], [x1, TRUSS_TOP_Y + 0.02, HALF_Z - 0.16], 0.032, 0.032, colLight, { groundY: 0.0 });
        addOrientedBeam(poolGl, [bx, TRUSS_TOP_Y + 0.02, HALF_Z - 0.16], [x1, TRUSS_TOP_Y + 0.02, -HALF_Z + 0.16], 0.032, 0.032, colLight, { groundY: 0.0 });
        // Mid-bay web stiffeners on box girders
        const xm = bx + BAY_LEN * 0.5;
        for (const sz of [-HALF_Z, HALF_Z]) {
          poolDk.get(32).addBox(xm, SOFFIT_Y + 0.18, sz + Math.sign(sz) * 0.13, 0.045, 0.30, 0.045, colWeath, { groundY: 0.0 });
        }
      }
    }

    // Main twin steel H-column portal piers supporting main span ends at X = ±8.40
    for (const sx of [-1, 1]) {
      const px = sx * SPAN_X;
      for (const sz of [-HALF_Z, HALF_Z]) {
        addHColumn(poolDk, px, PLINTH_Y + 0.24, sz, TRUSS_TOP_Y - PLINTH_Y - 0.18, 0.42, colDark, { groundY: PLINTH_Y });
      }
      // Portal cross-cap girder & knee braces beneath deck
      poolGr.get(48).addBox(px, SOFFIT_Y - 0.24, 0, 0.40, 0.42, HALF_Z * 2 + 0.28, colGreen, { groundY: 0.0 });
      for (const sz of [-1, 1]) {
        addOrientedBeam(poolDk, [px, SOFFIT_Y - 1.05, sz * HALF_Z], [px, SOFFIT_Y - 0.26, sz * (HALF_Z - 0.85)], 0.09, 0.09, colDark, { groundY: 0.0 });
      }
      // Portal overhead tie arch beam
      poolGr.get(48).addBox(px, TRUSS_TOP_Y + 0.08, 0, 0.36, 0.32, HALF_Z * 2 + 0.30, colGreen, { groundY: 0.0 });
    }

    nodeMap.set("Module_A_Primary_Asset", scene.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_B_Corner_Or_Variant (Switchback Stair Towers + Bike Channel + Spare Kit Bays)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_B_Corner_Or_Variant");
    const poolDk = createPrimPool(grp, matSteelDark, "tower_dark_steel");
    const poolGl = createPrimPool(grp, matSteelGalv, "tower_galv_steel");
    const poolCn = createPrimPool(grp, matConcrete, "tower_steps_conc");
    const poolGr = createPrimPool(grp, matGreenPaint, "tower_green_variant");

    const buildStairFlight = (xStart, yStart, xEnd, yEnd, zCenter, width, hasBikeChannel) => {
      const zMin = zCenter - width * 0.5;
      const zMax = zCenter + width * 0.5;
      // Twin inclined I-beam stringers anchored cleanly inside concrete plinth (never dipping below Y=0.000)
      const strY0 = Math.max(PLINTH_Y, yStart);
      addOrientedBeam(poolDk, [xStart, strY0 - 0.02, zMin + 0.08], [xEnd, yEnd - 0.10, zMin + 0.08], 0.075, 0.11, colDark, { groundY: PLINTH_Y });
      addOrientedBeam(poolDk, [xStart, strY0 - 0.02, zMax - 0.08], [xEnd, yEnd - 0.10, zMax - 0.08], 0.075, 0.11, colDark, { groundY: PLINTH_Y });
      // Center stiffener spine stringer beneath treads
      addOrientedBeam(poolDk, [xStart, strY0 - 0.03, zCenter], [xEnd, yEnd - 0.11, zCenter], 0.045, 0.085, colDark, { groundY: PLINTH_Y });

      // 16 individual beveled concrete/steel treads + ribbed non-slip nosings + closed steel riser kickplates
      const mbCn = poolCn.get(N_STEPS * 48);
      const mbGl = poolGl.get(N_STEPS * 64);
      const riseH = (yEnd - yStart) / N_STEPS;
      for (let s = 0; s < N_STEPS; s++) {
        const t = (s + 0.5) / N_STEPS;
        const stepX = xStart + (xEnd - xStart) * t;
        const stepY = yStart + (yEnd - yStart) * ((s + 1) / N_STEPS);
        const treadW = Math.abs(xEnd - xStart) / N_STEPS;
        mbCn.addBox(stepX, stepY - 0.032, zCenter, treadW + 0.03, 0.064, width - 0.12, colLight, { groundY: PLINTH_Y });
        // Riser kickplate
        const riseX = stepX + Math.sign(xStart - xEnd) * (treadW * 0.48);
        mbGl.addBox(riseX, stepY - riseH * 0.5, zCenter, 0.022, riseH - 0.01, width - 0.14, colDark, { groundY: PLINTH_Y });
        // Safety yellow/ochre front nosing edge lip
        const noseX = stepX + Math.sign(xStart - xEnd) * (treadW * 0.45);
        mbGl.addBox(noseX, stepY + 0.002, zCenter, 0.048, 0.016, width - 0.16, colOchre, { groundY: PLINTH_Y });
      }

      // Optional bike-wheeling U-channel gutter along outer edge (East variant!)
      if (hasBikeChannel) {
        const bz = zCenter + (zCenter > 0 ? width * 0.34 : -width * 0.34);
        addOrientedBeam(poolGr, [xStart, yStart + 0.02, bz], [xEnd, yEnd + 0.02, bz], 0.08, 0.025, colGreen, { groundY: PLINTH_Y });
      }
    };

    for (const sx of [-1, 1]) {
      const isEast = sx > 0;
      const xUpperIn = sx * SPAN_X;
      const xUpperOut = sx * (SPAN_X + UPPER_LAND_W);
      const xMidIn = sx * (SPAN_X + UPPER_LAND_W + FLIGHT_RUN);
      const xMidOut = sx * (SPAN_X + UPPER_LAND_W + FLIGHT_RUN + MID_LAND_W);

      // Upper landing platform (Y = 5.30 m)
      poolCn.get(48).addBox((xUpperIn + xUpperOut) * 0.5, DECK_Y - 0.14, 0, UPPER_LAND_W + 0.12, 0.28, HALF_Z * 2 + 0.20, colLight, { groundY: PLINTH_Y });
      poolDk.get(48).addBox((xUpperIn + xUpperOut) * 0.5, DECK_Y - 0.26, 0, UPPER_LAND_W + 0.20, 0.18, HALF_Z * 2 + 0.28, colDark, { groundY: PLINTH_Y });

      // Mid landing platform (Y = 2.73 m)
      poolCn.get(48).addBox((xMidIn + xMidOut) * 0.5, MID_Y - 0.13, 0, MID_LAND_W + 0.12, 0.26, HALF_Z * 2 + 0.20, colLight, { groundY: PLINTH_Y });
      poolDk.get(48).addBox((xMidIn + xMidOut) * 0.5, MID_Y - 0.24, 0, MID_LAND_W + 0.20, 0.16, HALF_Z * 2 + 0.28, colDark, { groundY: PLINTH_Y });

      // Tower corner H-columns + cross X-bracing
      for (const sz of [-HALF_Z, HALF_Z]) {
        addHColumn(poolDk, xUpperOut, PLINTH_Y + 0.24, sz, DECK_Y - PLINTH_Y + 2.20, 0.30, colDark, { groundY: PLINTH_Y });
        addHColumn(poolDk, xMidIn, PLINTH_Y + 0.24, sz, MID_Y - PLINTH_Y + 2.15, 0.28, colDark, { groundY: PLINTH_Y });
        addHColumn(poolDk, xMidOut, PLINTH_Y + 0.24, sz, MID_Y - PLINTH_Y + 2.15, 0.28, colDark, { groundY: PLINTH_Y });
      }
      // X-brace bay under mid-landing
      addOrientedBeam(poolGr, [xMidIn, PLINTH_Y + 0.30, -HALF_Z], [xMidOut, MID_Y - 0.26, -HALF_Z], 0.045, 0.045, colGreen, { groundY: PLINTH_Y });
      addOrientedBeam(poolGr, [xMidOut, PLINTH_Y + 0.30, -HALF_Z], [xMidIn, MID_Y - 0.26, -HALF_Z], 0.045, 0.045, colGreen, { groundY: PLINTH_Y });
      addOrientedBeam(poolGr, [xMidIn, PLINTH_Y + 0.30, HALF_Z], [xMidOut, MID_Y - 0.26, HALF_Z], 0.045, 0.045, colGreen, { groundY: PLINTH_Y });
      addOrientedBeam(poolGr, [xMidOut, PLINTH_Y + 0.30, HALF_Z], [xMidIn, MID_Y - 0.26, HALF_Z], 0.045, 0.045, colGreen, { groundY: PLINTH_Y });

      // Lower switchback flight (+Z lane) & Upper flight (-Z lane)
      buildStairFlight(xUpperOut, PLINTH_Y, xMidIn, MID_Y, 1.10, 1.72, isEast);
      buildStairFlight(xMidIn, MID_Y, xUpperOut, DECK_Y, -1.10, 1.72, isEast);
    }

    // North staging pad spare kitbash variant modules (modular truss extension bay at X = -4.2, Z = -4.45)
    {
      const cx = -4.2;
      const cz = -4.45;
      const bw = 2.6;
      const bh = 2.05;
      const bz = 0.85;
      poolCn.get(48).addBox(cx, PLINTH_Y + 0.14, cz, bw, 0.28, bz * 2, colLight, { groundY: PLINTH_Y });
      for (const sz of [-bz, bz]) {
        poolDk.get(48).addBox(cx, PLINTH_Y + 0.24, cz + sz, bw + 0.1, 0.18, 0.16, colDark, { groundY: PLINTH_Y });
        poolGr.get(48).addBox(cx, PLINTH_Y + bh, cz + sz, bw + 0.1, 0.16, 0.16, colGreen, { groundY: PLINTH_Y });
        for (const ox of [-bw * 0.5, 0, bw * 0.5]) {
          poolDk.get(48).addBox(cx + ox, PLINTH_Y + bh * 0.5 + 0.12, cz + sz, 0.14, bh - 0.16, 0.14, colDark, { groundY: PLINTH_Y });
        }
        addOrientedBeam(poolGr, [cx - bw * 0.5, PLINTH_Y + 0.30, cz + sz], [cx, PLINTH_Y + bh - 0.08, cz + sz], 0.055, 0.055, colGreen, { groundY: PLINTH_Y });
        addOrientedBeam(poolGr, [cx, PLINTH_Y + bh - 0.08, cz + sz], [cx + bw * 0.5, PLINTH_Y + 0.30, cz + sz], 0.055, 0.055, colGreen, { groundY: PLINTH_Y });
      }
      // Corner transition deck cube staged at X = +4.4, Z = -4.45
      poolCn.get(48).addBox(4.4, PLINTH_Y + 0.16, cz, 2.2, 0.32, 1.85, colLight, { groundY: PLINTH_Y });
      poolGr.get(48).addBox(4.4, PLINTH_Y + 0.36, cz + 0.85, 2.2, 0.14, 0.14, colGreen, { groundY: PLINTH_Y });
      poolGr.get(48).addBox(4.4, PLINTH_Y + 0.36, cz - 0.85, 2.2, 0.14, 0.14, colGreen, { groundY: PLINTH_Y });
      for (const ox of [-0.95, 0.95]) {
        addHColumn(poolDk, 4.4 + ox, PLINTH_Y + 0.32, cz - 0.80, 1.65, 0.18, colDark, { groundY: PLINTH_Y });
      }
    }

    nodeMap.set("Module_B_Corner_Or_Variant", scene.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_C_Secondary_Fixture (Balustrade Pickets, Dual-Height Handrails, Wind Baffles, Benches, Downspouts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_C_Secondary_Fixture");
    const poolGl = createPrimPool(grp, matSteelGalv, "fixture_rails_pickets");
    const poolDk = createPrimPool(grp, matSteelDark, "fixture_baffles_pipes");
    const poolGr = createPrimPool(grp, matGreenPaint, "fixture_benches");

    // Vertical picket safety balustrades along both sides of main bridge span (1.18m high)
    for (const sz of [-HALF_Z + 0.12, HALF_Z - 0.12]) {
      poolGl.get(48).addBox(0, DECK_Y + 1.18, sz, SPAN_X * 2, 0.055, 0.055, colLight, { groundY: 0.0 });
      poolGl.get(48).addBox(0, DECK_Y + 0.62, sz, SPAN_X * 2, 0.028, 0.036, colWeath, { groundY: 0.0 });
      poolGl.get(48).addBox(0, DECK_Y + 0.16, sz, SPAN_X * 2, 0.045, 0.045, colLight, { groundY: 0.0 });
      // ADA lower stainless grab rail
      poolGl.get(48).addBox(0, DECK_Y + 0.88, sz - Math.sign(sz) * 0.09, SPAN_X * 2, 0.040, 0.040, colOchre, { groundY: 0.0 });
      for (let m = 0; m < BAY_COUNT * 2; m++) {
        const mx = -SPAN_X + (m + 0.5) * (BAY_LEN * 0.5);
        poolGl.get(32).addBox(mx, DECK_Y + 0.88, sz - Math.sign(sz) * 0.045, 0.024, 0.024, 0.09, colDark, { groundY: 0.0 });
      }

      const mbP = poolGl.get(4200);
      const nPickets = 112;
      for (let i = 0; i <= nPickets; i++) {
        const px = -SPAN_X + (i / nPickets) * SPAN_X * 2;
        const w = i % 14 === 0 ? 0.042 : 0.018;
        mbP.addBox(px, DECK_Y + 0.67, sz, w, 1.02, w, colLight, { groundY: 0.0 });
      }
    }

    // Stair flight railings + pickets on both West & East switchback towers
    const addFlightRail = (x0, y0, x1, y1, z) => {
      poolGl.get(80).addTube([[x0, y0 + 1.04, z], [x1, y1 + 1.04, z]], 0.025, 6, colLight, { groundY: PLINTH_Y });
      poolGl.get(80).addTube([[x0, y0 + 0.84, z], [x1, y1 + 0.84, z]], 0.018, 6, colOchre, { groundY: PLINTH_Y });
      poolGl.get(80).addTube([[x0, y0 + 0.18, z], [x1, y1 + 0.18, z]], 0.020, 6, colLight, { groundY: PLINTH_Y });
      const mbR = poolGl.get(900);
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const rx = x0 + (x1 - x0) * t;
        const ry = y0 + (y1 - y0) * t;
        mbR.addBox(rx, ry + 0.60, z, 0.024, 0.88, 0.024, colLight, { groundY: PLINTH_Y });
      }
    };
    for (const sx of [-1, 1]) {
      const xU = sx * (SPAN_X + UPPER_LAND_W);
      const xM = sx * (SPAN_X + UPPER_LAND_W + FLIGHT_RUN);
      const xMo = sx * (SPAN_X + UPPER_LAND_W + FLIGHT_RUN + MID_LAND_W);
      addFlightRail(xU, PLINTH_Y, xM, MID_Y, 1.92);
      addFlightRail(xU, PLINTH_Y, xM, MID_Y, 0.24);
      addFlightRail(xM, MID_Y, xU, DECK_Y, -0.24);
      addFlightRail(xM, MID_Y, xU, DECK_Y, -1.92);

      // Guardrails closing outer edges of mid-landing & upper landing
      poolGl.get(160).addBox(xMo, MID_Y + 1.06, 0, 0.055, 0.055, HALF_Z * 2, colLight, { groundY: PLINTH_Y });
      for (let k = -8; k <= 8; k++) {
        poolGl.get(60).addBox(xMo, MID_Y + 0.56, k * 0.22, 0.022, 0.96, 0.022, colLight, { groundY: PLINTH_Y });
      }
      // Mid-landing steel rest bench (Guadalajara green slats)
      poolGr.get(120).addBox((xM + xMo) * 0.5 + sx * 0.22, MID_Y + 0.44, 0, 0.42, 0.055, 1.35, colGreen, { groundY: PLINTH_Y });
      poolDk.get(120).addBox((xM + xMo) * 0.5 + sx * 0.22, MID_Y + 0.22, -0.50, 0.34, 0.44, 0.08, colDark, { groundY: PLINTH_Y });
      poolDk.get(120).addBox((xM + xMo) * 0.5 + sx * 0.22, MID_Y + 0.22, 0.50, 0.34, 0.44, 0.08, colDark, { groundY: PLINTH_Y });

      // Downspout rainwater drainpipes running down main H-column piers
      for (const sz of [-HALF_Z + 0.24, HALF_Z - 0.24]) {
        poolDk.get(120).addCylinder(sx * SPAN_X + sx * 0.24, PLINTH_Y + 0.24, sz, 0.052, 0.052, TRUSS_TOP_Y - PLINTH_Y - 0.2, 10, colDark, { groundY: PLINTH_Y });
      }

      // Perforated wind-baffle louver fins along upper landing sides
      for (let f = 0; f < 6; f++) {
        const fx = sx * (SPAN_X + 0.25 + f * 0.30);
        for (const sz of [-HALF_Z - 0.06, HALF_Z + 0.06]) {
          poolDk.get(40).addBox(fx, DECK_Y + 1.05, sz, 0.04, 1.85, 0.14, shadeColor(colWeath, 0.90), { yaw: sx * 0.35, groundY: PLINTH_Y });
        }
      }
    }

    // Standalone spare guardrail panel rack staged on South plinth (X = -3.4, Z = +4.45)
    poolGl.get(160).addBox(-3.4, PLINTH_Y + 1.15, 4.45, 2.2, 0.055, 0.055, colLight, { groundY: PLINTH_Y });
    poolGl.get(160).addBox(-3.4, PLINTH_Y + 0.16, 4.45, 2.2, 0.055, 0.055, colLight, { groundY: PLINTH_Y });
    for (let k = -6; k <= 6; k++) {
      poolGl.get(40).addBox(-3.4 + k * 0.17, PLINTH_Y + 0.65, 4.45, 0.024, 0.98, 0.024, colLight, { groundY: PLINTH_Y });
    }

    nodeMap.set("Module_C_Secondary_Fixture", scene.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_D_Canopy_Or_Cover (Curved Arched Vault Roof + Spare Arch Module)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
    const poolRf = createPrimPool(grp, matCanopy, "canopy_vault_sheets");
    const poolGr = createPrimPool(grp, matGreenPaint, "canopy_arch_ribs");
    const poolGl = createPrimPool(grp, matSteelGalv, "canopy_purlins");

    const buildVaultedCanopy = (cx, ySpring, cz, lenX, halfSpanZ, archRise, nRibs) => {
      // Corrugated translucent/light arched outer skin + inner soffit (strict peak <= 8.52m)
      addParametricPatch(
        poolRf,
        Math.max(24, nRibs * 6),
        16,
        (u, v) => {
          const x = cx - lenX * 0.5 + u * lenX;
          const ang = (v - 0.5) * Math.PI;
          const z = cz + Math.sin(ang) * (halfSpanZ + 0.24);
          const corr = 0.018 * Math.sin(u * Math.PI * 52);
          const y = ySpring + Math.cos(ang) * archRise + corr;
          return [x, y, z];
        },
        (_u, v) => (Math.abs(v - 0.5) > 0.42 ? colGreen : colLight),
        { groundY: 0.0, uvScaleU: 10, uvScaleV: 3 }
      );

      // Structural curved arch ribs
      for (let i = 0; i < nRibs; i++) {
        const rx = cx - lenX * 0.5 + (i / (nRibs - 1)) * lenX;
        const pts = [];
        for (let k = 0; k <= 14; k++) {
          const ang = (k / 14 - 0.5) * Math.PI;
          pts.push([rx, ySpring - 0.05 + Math.cos(ang) * archRise, cz + Math.sin(ang) * (halfSpanZ + 0.14)]);
        }
        poolGr.get(240).addTube(pts, 0.052, 7, colGreen, { groundY: 0.0 });
      }
      // Longitudinal steel roof purlins & gutter fascia eaves
      for (const frac of [-0.46, -0.24, 0.0, 0.24, 0.46]) {
        const ang = frac * Math.PI;
        const pz = cz + Math.sin(ang) * (halfSpanZ + 0.16);
        const py = ySpring - 0.03 + Math.cos(ang) * archRise;
        poolGl.get(40).addBox(cx, py, pz, lenX + 0.12, 0.055, 0.055, colLight, { groundY: 0.0 });
      }
    };

    // Main bridge arched vault canopy (peaks at 7.45 + 1.03 = 8.48 m <= 8.6 m!)
    buildVaultedCanopy(0.0, TRUSS_TOP_Y + 0.10, 0.0, SPAN_X * 2 + 0.80, HALF_Z + 0.08, 1.02, 9);

    // West & East upper landing protective arched canopies
    for (const sx of [-1, 1]) {
      buildVaultedCanopy(sx * (SPAN_X + UPPER_LAND_W * 0.5), TRUSS_TOP_Y - 0.02, 0.0, UPPER_LAND_W + 0.55, HALF_Z + 0.04, 0.78, 3);
      // Lower angled mid-landing canopy hood
      buildVaultedCanopy(sx * (SPAN_X + UPPER_LAND_W + FLIGHT_RUN + MID_LAND_W * 0.5), MID_Y + 2.06, 0.0, MID_LAND_W + 0.45, HALF_Z + 0.04, 0.62, 3);
    }

    // Standalone spare curved canopy arch kit module staged at North center (X = 0.0, Z = -4.45)
    buildVaultedCanopy(0.0, PLINTH_Y + 1.35, -4.45, 2.55, 0.96, 0.72, 3);
    for (const ox of [-1.20, 1.20]) {
      for (const sz of [-0.96, 0.96]) {
        poolGl.get(36).addCylinder(ox, PLINTH_Y, -4.45 + sz, 0.055, 0.055, 1.35, 8, colDark, { groundY: PLINTH_Y });
      }
    }

    nodeMap.set("Module_D_Canopy_Or_Cover", scene.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Module_E_Signage_Or_Details (Overhead Signage Gantries, Route Shields, Clearance Plaques)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_E_Signage_Or_Details");
    const poolGr = createPrimPool(grp, matGreenPaint, "sign_panels");
    const poolDk = createPrimPool(grp, matSteelDark, "sign_frames");
    const poolO = createPrimPool(grp, matBrassSafety, "sign_chevrons");
    const poolGl = createPrimPool(grp, matWarmOled, "sign_text_accent");

    // Two wide directional overhead signage panels bolted onto bridge +Z and -Z faces
    for (const sz of [-HALF_Z - 0.24, HALF_Z + 0.24]) {
      poolDk.get(64).addBox(0, DECK_Y + 1.05, sz, 6.40, 1.38, 0.14, colDark, { groundY: 0.0 });
      poolGr.get(64).addBox(0, DECK_Y + 1.05, sz + Math.sign(sz) * 0.06, 6.18, 1.16, 0.08, colGreen, { groundY: 0.0 });
      // White/amber border & stylized letter bars ("AV. VALLARTA" / "PERIFERICO")
      poolO.get(40).addBox(0, DECK_Y + 1.56, sz + Math.sign(sz) * 0.11, 5.95, 0.048, 0.03, colLight, { groundY: 0.0 });
      poolO.get(40).addBox(0, DECK_Y + 0.54, sz + Math.sign(sz) * 0.11, 5.95, 0.048, 0.03, colLight, { groundY: 0.0 });
      for (let g = 0; g < 11; g++) {
        const gx = -2.45 + g * 0.49;
        poolGl.get(40).addBox(gx, DECK_Y + 1.18, sz + Math.sign(sz) * 0.11, 0.30, g % 4 === 0 ? 0.22 : 0.15, 0.032, colLight, { groundY: 0.0 });
        if (g < 8) {
          poolO.get(40).addBox(-1.75 + g * 0.49, DECK_Y + 0.82, sz + Math.sign(sz) * 0.11, 0.28, 0.11, 0.026, colAmber, { groundY: 0.0 });
        }
      }
      // Yellow/orange vehicular clearance sign plaques centered below soffit (4.9m clearance)
      poolO.get(40).addBox(0, SOFFIT_Y + 0.18, sz, 0.92, 0.42, 0.08, colAmber, { groundY: 0.0 });
      poolDk.get(40).addBox(0, SOFFIT_Y + 0.18, sz + Math.sign(sz) * 0.045, 0.64, 0.18, 0.02, colDark, { groundY: 0.0 });
    }

    // Chevron hazard stripes wrapped on main portal piers facing road
    for (const sx of [-1, 1]) {
      for (const sz of [-HALF_Z, HALF_Z]) {
        for (let st = 0; st < 6; st++) {
          poolO.get(32).addBox(sx * SPAN_X, PLINTH_Y + 0.55 + st * 0.28, sz + Math.sign(sz) * 0.22, 0.44, 0.14, 0.04, st % 2 === 0 ? colOrange : colLight, { groundY: PLINTH_Y });
        }
      }
    }

    // Standalone highway signage gantry portal staged on South plinth (X = +0.5, Z = +4.45)
    {
      const gx = 0.5;
      const gz = 4.45;
      poolDk.get(48).addCylinder(gx - 1.9, PLINTH_Y, gz, 0.09, 0.08, 2.38, 12, colDark, { groundY: PLINTH_Y });
      poolDk.get(48).addCylinder(gx + 1.9, PLINTH_Y, gz, 0.09, 0.08, 2.38, 12, colDark, { groundY: PLINTH_Y });
      poolDk.get(48).addBox(gx, PLINTH_Y + 2.32, gz, 4.10, 0.18, 0.16, colDark, { groundY: PLINTH_Y });
      poolGr.get(48).addBox(gx, PLINTH_Y + 2.32, gz + 0.12, 3.15, 0.78, 0.10, colGreen, { groundY: PLINTH_Y });
      for (let k = 0; k < 6; k++) {
        poolGl.get(32).addBox(gx - 1.15 + k * 0.46, PLINTH_Y + 2.38, gz + 0.18, 0.28, 0.18, 0.025, colAmber, { groundY: PLINTH_Y });
      }
    }

    nodeMap.set("Module_E_Signage_Or_Details", scene.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware (Bolted Gusset Plates, Anchor Bolts, Amber OLED Lighting, Bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Module_G_Accent_Hardware");
    const poolDk = createPrimPool(grp, matSteelDark, "hw_gussets_bollards");
    const poolO = createPrimPool(grp, matBrassSafety, "hw_bolts_flanges");
    const poolGlow = createPrimPool(grp, matWarmOled, "hw_oled_fixtures");

    // Gusset plates + 4-bolt hex clusters at every main truss chord node!
    for (const sz of [-HALF_Z, HALF_Z]) {
      const zOut = sz + Math.sign(sz) * 0.13;
      for (let i = 0; i <= BAY_COUNT; i++) {
        const bx = -SPAN_X + i * BAY_LEN;
        poolDk.get(40).addBox(bx, SOFFIT_Y + 0.30, zOut, 0.46, 0.44, 0.036, colDark, { groundY: 0.0 });
        addBoltCluster(poolO, bx, SOFFIT_Y + 0.30, zOut + Math.sign(sz) * 0.024, "z", 0.15, 0.14, colOchre, 0.018);

        poolDk.get(40).addBox(bx, TRUSS_TOP_Y - 0.08, zOut, 0.44, 0.40, 0.036, colDark, { groundY: 0.0 });
        addBoltCluster(poolO, bx, TRUSS_TOP_Y - 0.08, zOut + Math.sign(sz) * 0.024, "z", 0.14, 0.13, colOchre, 0.018);
      }
    }

    // Column steel base anchor flange plates + perimeter anchor bolts at all tower & portal piers
    for (const sx of [-1, 1]) {
      for (const px of [sx * 8.40, sx * 10.40, sx * 15.20, sx * 17.05]) {
        for (const sz of [-HALF_Z, HALF_Z]) {
          poolDk.get(40).addBox(px, PLINTH_Y + 0.26, sz, 0.54, 0.04, 0.54, colDark, { groundY: PLINTH_Y });
          for (const bx of [-0.20, 0.20]) {
            for (const bz of [-0.20, 0.20]) {
              poolO.get(32).addCylinder(px + bx, PLINTH_Y + 0.28, sz + bz, 0.020, 0.020, 0.055, 6, colOchre, { groundY: PLINTH_Y });
            }
          }
        }
      }
      // Diagonal turnbuckle tension rods on lower portal bays
      for (const sz of [-HALF_Z, HALF_Z]) {
        poolO.get(40).addCylinder(sx * 16.12, PLINTH_Y + 1.38, sz, 0.042, 0.042, 0.18, 8, colOchre, { groundY: PLINTH_Y });
      }
    }

    // Warm amber OLED under-deck soffit downlights & overhead truss linear strips
    for (let i = 0; i < BAY_COUNT; i++) {
      const bx = -SPAN_X + (i + 0.5) * BAY_LEN;
      poolGlow.get(48).addBox(bx, SOFFIT_Y - 0.10, 0.0, 0.72, 0.045, 0.18, colAmber, { groundY: 0.0, aoStrength: 0.01 });
      poolGlow.get(48).addBox(bx, TRUSS_TOP_Y - 0.09, 0.0, 0.96, 0.042, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.01 });
    }
    // Amber safety clearance beacons on top & bottom corners of main portal frames
    for (const sx of [-1, 1]) {
      for (const sz of [-HALF_Z - 0.18, HALF_Z + 0.18]) {
        poolGlow.get(120).addSphere(sx * SPAN_X, TRUSS_TOP_Y + 0.28, sz, 0.082, 0.072, 0.082, 8, 12, colOrange, { groundY: 0.0, aoStrength: 0.01 });
        poolGlow.get(120).addSphere(sx * SPAN_X, SOFFIT_Y + 0.04, sz, 0.070, 0.060, 0.070, 8, 12, colAmber, { groundY: 0.0, aoStrength: 0.01 });
      }
    }

    // Anti-bump protective bollards lining South staging strip & both stair entries (12 total)
    const bollards = [
      [-9.0, 1.95], [-9.0, 0.22], [9.0, 1.95], [9.0, 0.22],
      [3.4, 4.0], [4.0, 4.0], [4.6, 4.0], [3.4, 4.9], [4.0, 4.9], [4.6, 4.9],
      [-5.6, -4.45], [5.8, -4.45],
    ];
    for (const [bx, bz] of bollards) {
      poolDk.get(140).addLathe(bx, PLINTH_Y, bz, [
        [0.085, 0.0], [0.085, 0.04], [0.058, 0.06], [0.058, 0.72], [0.064, 0.76], [0.056, 0.84], [0.0, 0.86],
      ], 10, colDark, { groundY: PLINTH_Y });
      poolGlow.get(64).addCylinder(bx, PLINTH_Y + 0.68, bz, 0.062, 0.062, 0.055, 10, colAmber, { groundY: PLINTH_Y, aoStrength: 0.01 });
    }

    nodeMap.set("Module_G_Accent_Hardware", scene.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childParts = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = childParts.map((partName) => {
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
    parts: [rootName, ...childParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildP43();
