#!/usr/bin/env node
/**
 * Wave-7 Landmark Shard Builder: L118
 * Auditorio Telmex Fachada y Explanada Belenes (Zapopan, Guadalajara Metro)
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
const SHARD_ID = "L118";
const BUILDER_NAME = "build_L118.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Periferico Norte Belenes";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.0));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.05));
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

function addStrut(mb, p0, p1, radius, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const mid = [(p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5];
  mb.addTube([p0, mid, p1], radius, segs, rgba, opts);
}

function buildL118() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L118_Auditorio_Telmex_Belenes");

  // Warm Zero-Blue PBR Materials (palette: #DCD6CC #A69B8D #524D47 #D8914E #2D6A4F #FF6B00)
  const matAsphaltPlaza = scene.addMaterial("Explanada_Asfalto_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.85,
  });
  const matConcreteShell = scene.addMaterial("Concreto_Arquitectonico_Telmex", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matStoneTrim = scene.addMaterial("Cantera_Y_Piso_Explanada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matDarkSteel = scene.addMaterial("Acero_Bronce_Estructural", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
    doubleSided: true,
  });
  const matTimberWarm = scene.addMaterial("Madera_Acustica_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Atrio_Ambar", {
    baseColorFactor: [0.42, 0.33, 0.24, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Explanada_Belenes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_Telmex", {
    baseColorFactor: [1.0, 0.84, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Linear color tokens (zero cool-blue/cyan)
  const colIvoryConc = hexToLinear("#DCD6CC");
  const colWarmTaupe = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colAsphalt = hexToLinear("#2F2B28");
  const colBasalt = hexToLinear("#3E3935");
  const colOchre = hexToLinear("#D8914E");
  const colTimber = hexToLinear("#8B5A34");
  const colTimberLight = hexToLinear("#B0784B");
  const colBronze = hexToLinear("#8D6740");
  const colSteel = hexToLinear("#322E2A");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#467B52");
  const colPrimavera = hexToLinear("#F0AD38");
  const colTabachin = hexToLinear("#DF5A20");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Spatial dimensions matching WORK_QUEUE.json exactly:
  //   X in [-37.0, +37.0] (74.0m), Z in [-31.0, +31.0] (62.0m), Y in [0.0000, 25.8m] (<= 26.0m)
  //   +Z street edge (Periferico Norte Belenes): Z in [+25.0, +31.0]
  //   Raised 0.160m banqueta & explanada: X in [-35.5, +35.5], Z in [-29.0, +25.0]
  //   Front atrium facade curve plane at center: Z = +13.0
  //   entrance_main portal at (0, 13.0): clear hollow opening X in [-3.2, +3.2] (6.4m), Y in [0.16, 5.16] (5.0m)
  //   Walkable hollow atrium foyer inside: X in [-10.0, +10.0], Z in [+4.2, +13.0] (8.8m deep)

  const nodeMap = new Map();
  const facadeZ = 13.0;
  const frontCurveZ = (x) => facadeZ - Math.pow(Math.abs(x) / 29.0, 2.0) * 6.4;
  const rearCurveZ = (x) => -18.5 + Math.pow(Math.abs(x) / 29.0, 2.0) * 4.8;
  const drumTopY = (x, z) => {
    const tFront = clamp((z - (-18.5)) / 31.5, 0, 1);
    const wingDrop = Math.pow(Math.abs(x) / 29.0, 1.8) * 3.8;
    return 17.8 + tFront * 3.4 - wingDrop;
  };

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matAsphaltPlaza, "l118_road_asphalt");
    const poolStone = createPrimPool(grp, matStoneTrim, "l118_explanada_paving");
    const poolTact = createPrimPool(grp, matWarmOled, "l118_tactile_strips");
    const poolSteel = createPrimPool(grp, matDarkSteel, "l118_drain_grates");

    // Grounded base slab Y = 0.0000..0.0160 m across full 74x62m footprint
    poolBase.get(64).addBox(0, 0.008, 0, 74.0, 0.016, 62.0, colAsphalt, { groundY: 0.0 });

    // +Z Periferico Norte Belenes roadway apron (Z: +25.0..+31.0) with slight crown
    addParametricPatch(
      poolBase,
      96,
      10,
      (u, v) => {
        const x = -37.0 + u * 74.0;
        const z = 31.0 - v * 6.0;
        const crown = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.016 + crown, z];
      },
      (u, v) => (v > 0.80 || v < 0.14 ? colBasalt : colAsphalt),
      { groundY: 0.0, uvScaleU: 37, uvScaleV: 3 }
    );

    // Crosswalks & dashed lane markers on Periferico Norte Belenes
    const mbMk = poolStone.get(2000);
    for (const cx of [-29.0, 29.0]) {
      for (let i = 0; i < 6; i++) {
        mbMk.addBox(cx, 0.032, 25.8 + i * 0.82, 2.8, 0.012, 0.42, colIvoryConc, { groundY: 0.0 });
      }
    }
    for (let d = -6; d <= 6; d++) {
      mbMk.addBox(d * 4.8, 0.032, 28.0, 2.2, 0.010, 0.16, colAmber, { groundY: 0.0 });
    }

    // Continuous 0.16m raised banqueta & Belenes Explanada slab (X: -35.5..+35.5, Z: -29.0..+25.0)
    const isRamp = (x, z) => Math.abs(x) > 32.5 && z > 22.0;
    const plazaY = (x, z) => {
      if (isRamp(x, z)) {
        const tx = clamp((35.5 - Math.abs(x)) / 3.0, 0, 1);
        const tz = clamp((25.0 - z) / 3.0, 0, 1);
        return 0.022 + 0.138 * Math.min(1, (tx + tz) * 0.65);
      }
      const joint = Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.03 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.03 ? 0.004 : 0;
      return 0.160 - joint;
    };

    addParametricPatch(
      poolStone,
      104,
      68,
      (u, v) => {
        const x = -35.5 + u * 71.0;
        const z = 25.0 - v * 54.0;
        return [x, plazaY(x, z), z];
      },
      (u, v, p) => {
        const x = p[0];
        const z = p[2];
        if (Math.abs(x) < 6.0 && z > 12.5 && z < 25.0) {
          return (Math.floor((z + 20) * 1.0) % 2 === 0) ? colIvoryConc : colWarmTaupe;
        }
        if (z > 24.3 || Math.abs(x) > 34.7 || z < -28.2) return colCharcoal;
        const tile = (Math.floor((x + 40) * 0.5) + Math.floor((z + 30) * 0.5)) % 2;
        return tile === 0 ? shadeColor(colIvoryConc, 0.96) : shadeColor(colWarmTaupe, 1.03);
      },
      { groundY: 0.0, uvScaleU: 35.5, uvScaleV: 27 }
    );

    // Beveled 0.160m perimeter concrete curbs
    mbMk.addBox(0, 0.082, 24.92, 71.0, 0.156, 0.22, colCharcoal, { groundY: 0.0 });
    mbMk.addBox(0, 0.082, -28.92, 71.0, 0.156, 0.22, colCharcoal, { groundY: 0.0 });
    mbMk.addBox(-35.42, 0.082, -2.0, 0.22, 0.156, 54.0, colCharcoal, { groundY: 0.0 });
    mbMk.addBox(35.42, 0.082, -2.0, 0.22, 0.156, 54.0, colCharcoal, { groundY: 0.0 });

    // Sweeping stone ceremonial flanking step terraces (strictly clear of central X in [-8.2, +8.2]!)
    const mbTact = poolTact.get(4000);
    for (const side of [-1, 1]) {
      for (let s = 0; s < 5; s++) {
        const sh = 0.16;
        const yBot = 0.16 + s * sh;
        const w = 19.5 - s * 0.7;
        const zFront = 18.8 - s * 0.58;
        const cx = side * (18.2 + s * 0.25);
        mbMk.addBox(cx, yBot + sh * 0.5, zFront - 1.4, w, sh, 2.8, s % 2 === 0 ? colWarmTaupe : colIvoryConc, { groundY: 0.16 });
        mbTact.addBox(cx, yBot + sh - 0.015, zFront + 0.02, w - 0.4, 0.028, 0.05, colAmber, { groundY: yBot, aoStrength: 0.05 });
      }
      // Subtle amber radial walkway accent strips flanking central approach
      mbTact.addBox(side * 4.8, 0.164, 18.9, 0.18, 0.012, 11.4, colOchre, { groundY: 0.16, aoStrength: 0.04 });
    }

    // 4 Corner ADA yellow tactile wheelchair pads with truncated domes
    for (const sx of [-1, 1]) {
      for (const cz of [23.8, -27.4]) {
        const cx = sx * 34.0;
        mbTact.addBox(cx, 0.095, cz, 1.5, 0.022, 1.25, colAmber, { groundY: 0.0, aoStrength: 0.05 });
        for (let ix = -2; ix <= 2; ix++) {
          for (let iz = -2; iz <= 2; iz++) {
            mbTact.addCylinder(cx + ix * 0.25, 0.106, cz + iz * 0.22, 0.036, 0.024, 0.018, 6, colOrange, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
      }
    }

    // Recessed perimeter drainage grates along Z = 24.4
    const mbSt = poolSteel.get(1500);
    for (let gx = -30; gx <= 30; gx += 6) {
      if (Math.abs(gx) < 5) continue;
      for (let k = -2; k <= 2; k++) {
        mbSt.addBox(gx + k * 0.45, 0.164, 24.42, 0.26, 0.016, 0.34, colSteel, { groundY: 0.15 });
      }
    }

    // Radial fan-shaped plaza accent pavers in front of entrance_main
    for (let r = 0; r < 5; r++) {
      const rad = 5.2 + r * 1.45;
      const segs = 12 + r * 2;
      for (let k = 0; k < segs; k++) {
        const a = Math.PI * (0.12 + 0.76 * (k / (segs - 1)));
        const px = Math.cos(a) * rad;
        const pz = facadeZ + Math.sin(a) * rad * 0.85;
        if (pz > 24.0) continue;
        mbMk.addBox(px, 0.163, pz, 0.92, 0.010, 0.40, r % 2 === 0 ? colCharcoal : colOchre, {
          yaw: -a + Math.PI * 0.5,
          groundY: 0.16,
        });
      }
    }

    // Rear loading dock ramp & apron on -Z
    mbMk.addBox(0, 0.22, -26.0, 20.0, 0.14, 5.2, colBasalt, { groundY: 0.16 });
    mbMk.addBox(-10.5, 0.38, -26.0, 1.0, 0.44, 5.2, colWarmTaupe, { groundY: 0.16 });
    mbMk.addBox(10.5, 0.38, -26.0, 1.0, 0.44, 5.2, colWarmTaupe, { groundY: 0.16 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (True Open Walkable Atrium Portal + 8.8m-Deep Hollow Foyer)
  //    Center: (0, facadeZ = 13.0), side "+Z", width = 6.4m, height = 5.0m, depth = 8.8m
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStoneTrim, "l118_portal_stone");
    const poolWood = createPrimPool(grp, matTimberWarm, "l118_portal_parota");
    const poolSteel = createPrimPool(grp, matDarkSteel, "l118_portal_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l118_portal_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "l118_portal_lighting");

    const mbSt = poolStone.get(6000);
    const mbWd = poolWood.get(5000);
    const mbBz = poolSteel.get(5000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(4000);

    // Flush travertine threshold apron extending seamlessly from plaza into atrium lobby
    mbSt.addBox(0, 0.163, facadeZ + 0.6, 8.2, 0.012, 1.6, colIvoryConc, { groundY: 0.16 });

    // Sculpted flanking portal jamb piers (clear aperture between inner faces: X = -3.20..+3.20 = 6.40m!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 3.55, 2.74, facadeZ - 0.10, 0.70, 5.16, 1.35, colWarmTaupe, { groundY: 0.16 });
      mbBz.addBox(side * 3.22, 2.66, facadeZ + 0.56, 0.14, 5.00, 0.24, colBronze, { groundY: 0.16 });
      mbOl.addBox(side * 3.16, 2.66, facadeZ + 0.62, 0.06, 4.70, 0.04, colAmber, { groundY: 0.16, aoStrength: 0.03 });
      // Fluted monumental framing columns outside jambs
      mbSt.addCylinder(side * 4.45, 0.16, facadeZ + 0.62, 0.42, 0.36, 5.20, 20, colIvoryConc, {
        flutes: 12,
        fluteDepth: 0.075,
        rings: 4,
        groundY: 0.16,
      });
      // Swung-open pivot doors parked flush against interior jambs (X = ±3.02, Z = 10.6..12.8)
      const dx = side * 3.02;
      mbGl.addBox(dx, 2.52, facadeZ - 1.15, 0.07, 4.72, 2.10, colAmber, { groundY: 0.16 });
      mbBz.addBox(dx, 2.52, facadeZ - 2.20, 0.10, 4.76, 0.10, colBronze, { groundY: 0.16 });
      mbBz.addCylinder(dx - side * 0.10, 1.15, facadeZ - 1.90, 0.025, 0.025, 1.80, 8, colOchre, { groundY: 1.0 });
    }

    // Sweeping cantilevered Auditorio Telmex marquee canopy strictly ABOVE Y = 5.22m!
    addParametricPatch(
      poolSteel,
      36,
      10,
      (u, v) => {
        const x = -11.5 + u * 23.0;
        const arcZ = facadeZ + 0.2 + v * (7.2 - Math.pow(Math.abs(x) / 11.5, 2.0) * 2.2);
        const y = 5.28 + Math.pow(v, 1.4) * 0.42;
        return [x, y, arcZ];
      },
      colSteel,
      { groundY: 5.2, uvScaleU: 12, uvScaleV: 4 }
    );
    // Acoustic warm parota timber soffit slats under marquee
    for (let s = -18; s <= 18; s++) {
      const lx = s * 0.58;
      const lenZ = 6.6 - Math.pow(Math.abs(lx) / 11.5, 2.0) * 2.0;
      mbWd.addBox(lx, 5.24, facadeZ + lenZ * 0.5 + 0.2, 0.18, 0.08, lenZ, colTimberLight, { groundY: 5.15 });
    }
    // Sweeping marquee top edge & warm amber OLED ticker fascia
    addParametricPatch(
      poolGlow,
      32,
      2,
      (u, v) => {
        const x = -10.8 + u * 21.6;
        const z = facadeZ + 7.42 - Math.pow(Math.abs(x) / 11.5, 2.0) * 2.2;
        return [x, 5.74 + v * 0.34, z];
      },
      (u) => (Math.floor(u * 24) % 2 === 0 ? colOrange : colAmber),
      { groundY: 5.5, aoStrength: 0.02, uvScaleU: 16, uvScaleV: 1 }
    );

    // Upper portal transom fascia strictly above Y = 5.20m
    mbBz.addBox(0, 5.48, facadeZ, 9.6, 0.58, 1.25, colSteel, { groundY: 5.1 });

    // Hollow 8.8m-deep Walkable Atrium Lobby Interior (X: -10.0..+10.0, Z: +4.2..+13.0)
    addParametricPatch(
      poolStone,
      24,
      16,
      (u, v) => [-10.0 + u * 20.0, 0.164, facadeZ - v * 8.8],
      (u, v) => {
        const tx = Math.floor(u * 12);
        const tz = Math.floor(v * 8);
        return (tx + tz) % 2 === 0 ? colIvoryConc : colWarmTaupe;
      },
      { groundY: 0.16, uvScaleU: 10, uvScaleV: 4.4 }
    );
    // Acoustic wave-ribbed timber lobby ceiling at Y = 5.4..5.95
    addParametricPatch(
      poolWood,
      28,
      12,
      (u, v) => [-10.0 + u * 20.0, 5.48 + 0.24 * Math.sin(u * Math.PI * 8), 4.2 + v * 8.8],
      colTimberLight,
      { groundY: 5.0, uvScaleU: 8, uvScaleV: 4 }
    );

    // Side & rear lobby enclosing walls (clear of entrance!)
    mbSt.addBox(-9.88, 2.86, 8.6, 0.24, 5.40, 8.8, colIvoryConc, { groundY: 0.16 });
    mbSt.addBox(9.88, 2.86, 8.6, 0.24, 5.40, 8.8, colIvoryConc, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.86, 4.32, 20.0, 5.40, 0.24, colTimber, { groundY: 0.16 });

    // Flanking Taquilla / Ticket Desk (X = -6.8) & Lounge Bench (X = +6.8), central 6.4m clear!
    mbSt.addCylinder(-6.8, 0.16, 8.4, 1.35, 1.35, 1.05, 18, colWarmTaupe, { flutes: 14, fluteDepth: 0.06, groundY: 0.16 });
    mbWd.addCylinder(-6.8, 1.21, 8.4, 1.48, 1.48, 0.08, 18, colTimberLight, { groundY: 1.1 });
    mbWd.addBox(6.8, 0.44, 8.4, 1.15, 0.56, 3.80, colOchre, { groundY: 0.16 });
    mbSt.addBox(5.2, 0.36, 8.4, 0.90, 0.40, 2.00, colCharcoal, { groundY: 0.16 });

    // Three inner bronze hall doors on rear wall Z = 4.46
    for (const dx of [-3.6, 0.0, 3.6]) {
      mbBz.addBox(dx, 1.88, 4.48, 2.20, 3.44, 0.16, colBronze, { groundY: 0.16 });
      mbBz.addBox(dx, 1.86, 4.58, 1.84, 3.24, 0.06, colSteel, { groundY: 0.16 });
      mbOl.addBox(dx, 3.74, 4.58, 2.30, 0.08, 0.08, colAmber, { groundY: 3.5, aoStrength: 0.02 });
    }

    // Twin suspended concentric amber OLED chandeliers inside hollow atrium
    for (const cz of [6.8, 10.2]) {
      mbBz.addCylinder(0, 4.55, cz, 0.035, 0.035, 0.95, 8, colBronze, { groundY: 4.4 });
      mbOl.addRing(0, 4.48, cz, 1.20, 1.38, 0.09, 28, colAmber, { groundY: 4.4, aoStrength: 0.02 });
      mbOl.addRing(0, 4.24, cz, 0.62, 0.76, 0.07, 24, colOrange, { groundY: 4.1, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume (Curved Elliptical Concrete Drum + Rear Fly-Tower)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolConc = createPrimPool(grp, matConcreteShell, "l118_drum_concrete");
    const poolDark = createPrimPool(grp, matDarkSteel, "l118_drum_accents");
    const poolStone = createPrimPool(grp, matStoneTrim, "l118_drum_plinth");

    // Open entrance cutout check for front curved wall: X in [-3.35, +3.35], Y <= 5.24
    const isPortalHole = (x, y) => Math.abs(x) <= 3.35 && y <= 5.24;

    // Sweeping curved +Z main shell facade (X: -29..+29), stepped faceted architectural panels
    addParametricPatch(
      poolConc,
      72,
      30,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const zBase = frontCurveZ(x);
        const yMax = drumTopY(x, zBase);
        const y = 0.16 + v * (yMax - 0.16);
        const leanOut = Math.pow(v, 1.35) * 2.15 * (1.0 - Math.pow(Math.abs(x) / 31.0, 2.0));
        const panelSeam = Math.abs(Math.sin(u * Math.PI * 18)) < 0.05 ? -0.10 : 0.0;
        return [x, y, zBase + leanOut + panelSeam];
      },
      (u, v, p) => {
        if (p[1] < 5.3) return colWarmTaupe;
        if (Math.floor(v * 6) % 2 === 0) return colIvoryConc;
        return shadeColor(colIvoryConc, 0.94);
      },
      {
        groundY: 0.16,
        uvScaleU: 29,
        uvScaleV: 11,
        skipCell: (uMid, vMid) => {
          const x = -29.0 + uMid * 58.0;
          const zBase = frontCurveZ(x);
          const yMax = drumTopY(x, zBase);
          const y = 0.16 + vMid * (yMax - 0.16);
          return isPortalHole(x, y);
        },
      }
    );

    // Sweeping curved -Z rear acoustic drum shell
    addParametricPatch(
      poolConc,
      58,
      24,
      (u, v) => {
        const x = 29.0 - u * 58.0;
        const zBase = rearCurveZ(x);
        const yMax = drumTopY(x, zBase);
        const y = 0.16 + v * (yMax - 0.16);
        const rib = 0.12 * Math.sin(u * Math.PI * 24);
        return [x, y, zBase - Math.max(0, rib)];
      },
      (u, v) => (v < 0.22 ? colCharcoal : shadeColor(colWarmTaupe, 0.98)),
      { groundY: 0.16, uvScaleU: 29, uvScaleV: 9 }
    );

    // Curved -X and +X side wing concrete shells connecting front prow to rear drum
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolConc,
        36,
        24,
        (u, v) => {
          const z0 = rearCurveZ(sx * 29.0);
          const z1 = frontCurveZ(sx * 29.0);
          const z = sx > 0 ? z1 - u * (z1 - z0) : z0 + u * (z1 - z0);
          const bow = Math.sin(u * Math.PI) * 2.8;
          const x = sx * (29.0 + bow);
          const yMax = drumTopY(sx * 29.0, z);
          const y = 0.16 + v * (yMax - 0.16);
          const cant = Math.pow(v, 1.4) * 1.1;
          return [x + sx * cant, y, z];
        },
        (u, v) => (v < 0.18 ? colCharcoal : (Math.floor(u * 12) % 2 === 0 ? colIvoryConc : colWarmTaupe)),
        { groundY: 0.16, uvScaleU: 14, uvScaleV: 9 }
      );
    }

    // Elevated Rear Stagehouse / Fly-Tower (X: -15.8..+15.8, Z: -24.0..-8.5, Y: 0.16..24.2)
    const mbSt = poolStone.get(2000);
    const mbDk = poolDark.get(2000);
    const mbCn = poolConc.get(2000);
    mbCn.addBox(0, 12.18, -16.25, 31.6, 24.04, 15.5, colWarmTaupe, { groundY: 0.16 });
    mbSt.addBox(0, 1.46, -16.25, 32.0, 2.60, 15.9, colCharcoal, { groundY: 0.16 });

    // Acoustic concrete cladding bands across fly-tower exterior walls
    for (let h = 4.6; h <= 22.8; h += 3.2) {
      mbDk.addBox(0, h, -24.06, 31.8, 0.22, 0.22, colSteel, { groundY: h });
      for (const sx of [-1, 1]) {
        mbDk.addBox(sx * 15.86, h, -16.25, 0.22, 0.22, 15.6, colSteel, { groundY: h });
      }
    }
    // Fly-tower rear service loading bay doors (closed roll-up bronze shutters on -Z)
    for (const bx of [-5.2, 5.2]) {
      mbDk.addBox(bx, 2.48, -24.10, 4.4, 4.40, 0.16, colSteel, { groundY: 0.28 });
      mbSt.addBox(bx, 4.82, -24.24, 5.0, 0.30, 0.56, colCharcoal, { groundY: 4.5 });
    }

    // Flanking drum wing grounding plinths (left & right wing podium bases, clear of center portal!)
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 18.8, 0.85, 8.2, 19.6, 1.38, 10.6, colCharcoal, { groundY: 0.16 });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Monumental V-Pillars, Acoustic Louver Fins & Pilasters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolSteel = createPrimPool(grp, matDarkSteel, "l118_v_pillars_diagrid");
    const poolWood = createPrimPool(grp, matTimberWarm, "l118_acoustic_louvers");
    const poolConc = createPrimPool(grp, matConcreteShell, "l118_wing_pilasters");
    const poolGlow = createPrimPool(grp, matWarmOled, "l118_colonade_glow");

    const mbSt = poolSteel.get(12000);
    const mbWd = poolWood.get(12000);
    const mbCn = poolConc.get(6000);
    const mbOl = poolGlow.get(4000);

    // 4 Iconic Pairs of Tilted V-Shaped Structural Steel/Bronze Pillars cradling the cantilevered visor!
    // Strictly planted outside |X| >= 7.8 so entrance_main stays 100% open & monumental!
    const vBases = [-24.0, -18.2, -12.4, -7.8, 7.8, 12.4, 18.2, 24.0];
    for (const bx of vBases) {
      const zFoot = frontCurveZ(bx) + 3.6;
      const zTop = frontCurveZ(bx) + 6.4;
      const yTop = drumTopY(bx, frontCurveZ(bx)) - 0.5;
      mbSt.addCylinder(bx, 0.16, zFoot, 0.56, 0.48, 0.65, 12, colCharcoal, { groundY: 0.16 });
      addStrut(mbSt, [bx, 0.72, zFoot], [bx - 1.65, yTop, zTop], 0.28, 10, colSteel, { groundY: 0.7 });
      addStrut(mbSt, [bx, 0.72, zFoot], [bx + 1.65, yTop, zTop], 0.28, 10, colSteel, { groundY: 0.7 });
      // Cross-tie bracing collar mid-height
      const yMid = yTop * 0.52;
      const zMid = zFoot + (zTop - zFoot) * 0.52;
      addStrut(mbSt, [bx - 0.86, yMid, zMid], [bx + 0.86, yMid, zMid], 0.10, 6, colBronze, { groundY: yMid });
    }

    // Horizontal steel diagrid tie beam sweeping along front colonnade at Y = 5.65m and Y = 12.6m
    for (const ringY of [6.0, 12.4]) {
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const x = -27.0 + (i / 32) * 54.0;
        const tH = ringY / 21.0;
        const z = frontCurveZ(x) + 3.7 + tH * 2.5;
        pts.push([x, ringY, z]);
      }
      mbSt.addTube(pts, 0.14, 8, colBronze, { groundY: ringY });
    }

    // Iconic curved row of 66 vertical acoustic parota/terracotta louver fins on upper facade (Y = 6.2..drumTop)
    for (let i = 0; i < 66; i++) {
      const u = i / 65;
      const x = -27.5 + u * 55.0;
      const zBase = frontCurveZ(x);
      const yTop = drumTopY(x, zBase) - 1.1;
      const yBot = Math.abs(x) < 6.0 ? 6.25 : 5.85;
      const h = yTop - yBot;
      if (h < 1.0) continue;
      const lean = 2.0 * (1.0 - Math.pow(Math.abs(x) / 31.0, 2.0));
      const p0 = [x, yBot, zBase + 0.8 + lean * 0.25];
      const p1 = [x, yTop, zBase + 0.9 + lean * 0.96];
      const shade = i % 3 === 0 ? colTimberLight : i % 3 === 1 ? colOchre : colTimber;
      addStrut(mbWd, p0, p1, 0.13, 6, shade, { groundY: yBot });
    }

    // Vertical warm amber accent LED spines every 8th fin
    for (let i = 3; i < 65; i += 8) {
      const u = i / 65;
      const x = -27.5 + u * 55.0;
      const zBase = frontCurveZ(x);
      const yTop = drumTopY(x, zBase) - 1.2;
      const lean = 2.0 * (1.0 - Math.pow(Math.abs(x) / 31.0, 2.0));
      addStrut(mbOl, [x, 6.4, zBase + 0.92 + lean * 0.25], [x, yTop, zBase + 1.02 + lean * 0.95], 0.045, 6, colAmber, {
        groundY: 6.4,
        aoStrength: 0.03,
      });
    }

    // Sculpted flanking side pilasters & modernist fins along -X and +X drum wings
    for (const sx of [-1, 1]) {
      const z0 = rearCurveZ(sx * 29.0);
      const z1 = frontCurveZ(sx * 29.0);
      for (let k = 0; k < 11; k++) {
        const u = k / 10;
        const z = z0 + u * (z1 - z0);
        const bow = Math.sin(u * Math.PI) * 2.8;
        const x = sx * (29.25 + bow);
        const yTop = drumTopY(sx * 29.0, z) - 0.6;
        mbCn.addBox(x, (0.16 + yTop) * 0.5, z, 0.55, yTop - 0.16, 0.44, colCharcoal, { groundY: 0.16 });
        if (k % 2 === 1) {
          mbWd.addBox(x + sx * 0.34, 9.6, z, 0.18, 9.2, 0.22, colOchre, { groundY: 5.0 });
        }
      }
      // Curved monumental colonnade archway wing flanking the entrance plaza
      mbCn.addArcadeRow(sx * 19.2, 0.96, 11.4, 3, 4.4, 4.4, 1.35, 0.52, colWarmTaupe, {
        segs: 12,
        keystone: false,
        groundY: 0.96,
      });
    }

    // Sculpted concrete rear buttress piers along -Z
    for (let px = -24; px <= 24; px += 8) {
      if (Math.abs(px) < 12) continue;
      const rz = rearCurveZ(px);
      mbCn.addBox(px, 8.8, rz - 0.42, 0.85, 17.2, 0.90, colCharcoal, { groundY: 0.16 });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Curved Curtain Wall, Wing Ribbons & Mullions)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l118_curtain_wall_glass");
    const poolFrame = createPrimPool(grp, matDarkSteel, "l118_curtain_mullions");
    const poolGlow = createPrimPool(grp, matWarmOled, "l118_interior_atrium_glow");

    // Curved recessed double-height glass atrium wall (STRICTLY skipping entrance_main opening!)
    addParametricPatch(
      poolGlass,
      48,
      14,
      (u, v) => {
        const x = -22.5 + u * 45.0;
        const zBase = frontCurveZ(x) - 0.36;
        const y = 0.16 + v * 11.8;
        return [x, y, zBase];
      },
      (u, v) => shadeColor(colAmber, 0.72 + 0.18 * v),
      {
        groundY: 0.16,
        uvScaleU: 22,
        uvScaleV: 6,
        skipCell: (uMid, vMid) => {
          const x = -22.5 + uMid * 45.0;
          const y = 0.16 + vMid * 11.8;
          return Math.abs(x) <= 3.45 && y <= 5.30;
        },
      }
    );

    // Bronze vertical mullions & horizontal transoms across curved curtain wall (clear of doorway!)
    const mbFr = poolFrame.get(10000);
    for (let x = -22.0; x <= 22.0; x += 2.0) {
      const z = frontCurveZ(x) - 0.30;
      const yStart = Math.abs(x) < 3.45 ? 5.30 : 0.16;
      mbFr.addBox(x, (yStart + 12.0) * 0.5, z, 0.12, 12.0 - yStart, 0.18, colBronze, { groundY: yStart });
    }
    for (const ty of [3.1, 5.32, 7.6, 9.8, 12.0]) {
      for (let x = -22.0; x < 22.0; x += 2.0) {
        const xMid = x + 1.0;
        if (Math.abs(xMid) < 3.45 && ty < 5.2) continue;
        const z = frontCurveZ(xMid) - 0.30;
        mbFr.addBox(xMid, ty, z, 2.04, 0.14, 0.22, colSteel, { groundY: ty });
      }
    }

    // Subtle interior amber mezzanine glow ribbons visible behind glass curtain wall
    const mbGlw = poolGlow.get(2500);
    for (const gy of [6.4, 9.4]) {
      for (let x = -19.0; x <= 19.0; x += 3.8) {
        mbGlw.addBox(x, gy, frontCurveZ(x) - 0.65, 2.8, 0.16, 0.08, colOchre, { groundY: gy, aoStrength: 0.02 });
      }
    }

    // Horizontal recessed ribbon glazing along -X and +X wings
    for (const sx of [-1, 1]) {
      for (const wy of [4.2, 8.8, 13.0]) {
        for (let k = 1; k <= 8; k++) {
          const u = k / 10;
          const z = rearCurveZ(sx * 29.0) + u * (frontCurveZ(sx * 29.0) - rearCurveZ(sx * 29.0));
          const bow = Math.sin(u * Math.PI) * 2.8;
          const x = sx * (29.02 + bow + Math.pow(wy / 21.0, 1.4) * 1.1);
          poolGlass.get(200).addBox(x, wy, z, 0.12, 1.55, 2.35, colAmber, { groundY: wy });
          mbFr.addBox(x + sx * 0.12, wy + 0.84, z, 0.36, 0.16, 2.55, colSteel, { groundY: wy });
          mbFr.addBox(x + sx * 0.12, wy - 0.84, z, 0.36, 0.16, 2.55, colSteel, { groundY: wy });
        }
      }
    }

    // Rear stage-door & VIP greenroom recessed glazed bays on -Z
    for (const bx of [-18.0, 18.0]) {
      const rz = rearCurveZ(bx) - 0.08;
      poolGlass.get(120).addBox(bx, 3.2, rz, 4.2, 2.4, 0.12, colAmber, { groundY: 2.0 });
      mbFr.addBox(bx, 4.5, rz - 0.22, 4.6, 0.18, 0.52, colSteel, { groundY: 4.2 });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Sweeping Cantilevered Visor & Fly-Tower Parapets)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matConcreteShell, "l118_visor_cornice");
    const poolSteel = createPrimPool(grp, matDarkSteel, "l118_parapet_copings");
    const poolGlow = createPrimPool(grp, matWarmOled, "l118_cornice_amber_coves");

    // Iconic sweeping Auditorio Telmex cantilevered curved eyebrow visor crown (Y = 19.6..22.6m)
    addParametricPatch(
      poolTrim,
      64,
      10,
      (u, v) => {
        const x = -30.5 + u * 61.0;
        const zBack = frontCurveZ(x) - 0.8;
        const zTip = frontCurveZ(x) + 7.2 * (1.0 - Math.pow(Math.abs(x) / 31.5, 2.0)) + 1.1;
        const z = zBack + v * (zTip - zBack);
        const yBase = drumTopY(x, frontCurveZ(x)) - 0.15;
        const lift = Math.pow(v, 1.3) * 1.45 * (1.0 - Math.pow(Math.abs(x) / 32.0, 2.0));
        return [x, yBase + lift, z];
      },
      (u, v) => (v > 0.78 ? colCharcoal : colIvoryConc),
      { groundY: 16.0, uvScaleU: 30, uvScaleV: 5 }
    );

    // Visor soffit underside + crisp warm-amber indirect cove ribbon
    addParametricPatch(
      poolSteel,
      56,
      6,
      (u, v) => {
        const x = -30.0 + u * 60.0;
        const zBack = frontCurveZ(x) + 0.6;
        const zTip = frontCurveZ(x) + 6.9 * (1.0 - Math.pow(Math.abs(x) / 31.5, 2.0)) + 0.9;
        const z = zBack + v * (zTip - zBack);
        const yBase = drumTopY(x, frontCurveZ(x)) - 0.52;
        const lift = Math.pow(v, 1.3) * 1.45 * (1.0 - Math.pow(Math.abs(x) / 32.0, 2.0));
        return [x, yBase + lift, z];
      },
      colSteel,
      { flip: true, groundY: 16.0, uvScaleU: 28, uvScaleV: 3 }
    );

    addParametricPatch(
      poolGlow,
      52,
      2,
      (u, v) => {
        const x = -28.8 + u * 57.6;
        const zTip = frontCurveZ(x) + 7.15 * (1.0 - Math.pow(Math.abs(x) / 31.5, 2.0)) + 1.05;
        const yBase = drumTopY(x, frontCurveZ(x)) - 0.25 + 1.42 * (1.0 - Math.pow(Math.abs(x) / 32.0, 2.0));
        return [x, yBase + v * 0.28, zTip];
      },
      colAmber,
      { groundY: 18.0, aoStrength: 0.02, uvScaleU: 24, uvScaleV: 1 }
    );

    // Stepped mitered wrap cornice around rear fly-tower top (Y = 23.8..24.45m)
    const mbTr = poolTrim.get(3000);
    const mbSt = poolSteel.get(3000);
    mbTr.addCorniceProfile(0, 23.75, -16.25, 0, 0.58, null, colIvoryConc, {
      wrapRect: [31.9, 15.8],
      height: 0.55,
      groundY: 23.5,
    });
    mbSt.addBox(0, 24.38, -24.05, 32.4, 0.16, 0.52, colCharcoal, { groundY: 24.0 });
    mbSt.addBox(0, 24.38, -8.45, 32.4, 0.16, 0.52, colCharcoal, { groundY: 24.0 });
    mbSt.addBox(-15.95, 24.38, -16.25, 0.52, 0.16, 16.0, colCharcoal, { groundY: 24.0 });
    mbSt.addBox(15.95, 24.38, -16.25, 0.52, 0.16, 16.0, colCharcoal, { groundY: 24.0 });

    // Wing top parapet trim ribs around -X, +X, and -Z drum perimeter
    for (const sx of [-1, 1]) {
      const z0 = rearCurveZ(sx * 29.0);
      const z1 = frontCurveZ(sx * 29.0);
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const z = z0 + u * (z1 - z0);
        const bow = Math.sin(u * Math.PI) * 2.8;
        pts.push([sx * (30.1 + bow), drumTopY(sx * 29.0, z) + 0.10, z]);
      }
      mbSt.addTube(pts, 0.24, 8, colCharcoal, { groundY: 16.0 });
    }
    const rearPts = [];
    for (let i = 0; i <= 32; i++) {
      const x = -29.0 + (i / 32) * 58.0;
      const z = rearCurveZ(x);
      rearPts.push([x, drumTopY(x, z) + 0.12, z]);
    }
    mbSt.addTube(rearPts, 0.26, 8, colCharcoal, { groundY: 16.0 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Ribbed Barrel Shell, Skylight Monitor, Solar PV & HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matDarkSteel, "l118_vault_roof_metal");
    const poolConc = createPrimPool(grp, matConcreteShell, "l118_roof_deck_parapets");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l118_roof_skylight");
    const poolGlow = createPrimPool(grp, matWarmOled, "l118_roof_monitor_glow");

    // Curved standing-seam vaulted auditorium roof shell (Y up to ~23.2m)
    addParametricPatch(
      poolRoof,
      58,
      26,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const z0 = rearCurveZ(x);
        const z1 = frontCurveZ(x) + 1.4;
        const z = z0 + v * (z1 - z0);
        const edgeY = drumTopY(x, z);
        const archLift = 2.6 * Math.sin(v * Math.PI) * (1.0 - Math.pow(Math.abs(x) / 31.0, 2.2));
        const seam = 0.08 * Math.abs(Math.sin(u * Math.PI * 28));
        return [x, edgeY + archLift + seam, z];
      },
      (u, v) => ((Math.floor(u * 28) % 2 === 0) ? colCharcoal : colSteel),
      { groundY: 17.5, uvScaleU: 28, uvScaleV: 12 }
    );

    // Standing-seam structural arch ribs sweeping over the curved auditorium shell
    const mbRf = poolRoof.get(8000);
    for (let i = -24; i <= 24; i += 6) {
      const z0 = rearCurveZ(i);
      const z1 = frontCurveZ(i) + 1.4;
      const ribPts = [];
      for (let s = 0; s <= 12; s++) {
        const v = s / 12;
        const z = z0 + v * (z1 - z0);
        const y = drumTopY(i, z) + 2.65 * Math.sin(v * Math.PI) * (1.0 - Math.pow(Math.abs(i) / 31.0, 2.2)) + 0.16;
        ribPts.push([i, y, z]);
      }
      mbRf.addTube(ribPts, 0.16, 6, colBronze, { groundY: 18.0 });
    }

    // Elevated elliptical acoustic skylight cupola / lantern monitor (maxY ~25.55m <= 26.0m!)
    const mbCn = poolConc.get(3000);
    const mbGl = poolGlass.get(2000);
    const mbOl = poolGlow.get(1500);
    mbCn.addLathe(0, 22.8, 1.5, [[9.6, 0.0], [9.6, 0.72], [8.8, 0.90]], 28, colIvoryConc, { groundY: 22.5 });
    mbOl.addRing(0, 23.45, 1.5, 8.9, 9.25, 0.16, 28, colAmber, { groundY: 23.2, aoStrength: 0.02 });
    mbGl.addLathe(0, 23.62, 1.5, [[8.8, 0.0], [6.4, 0.85], [3.2, 1.42], [0.0, 1.65]], 24, colAmber, { groundY: 23.4 });
    // Bronze lantern ribs over glass cupola
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      addStrut(
        mbRf,
        [Math.cos(a) * 8.8, 23.66, 1.5 + Math.sin(a) * 8.8],
        [Math.cos(a) * 0.4, 25.30, 1.5 + Math.sin(a) * 0.4],
        0.09,
        6,
        colSteel,
        { groundY: 23.6 }
      );
    }

    // Rear Fly-Tower Azotea deck (Y = 24.20m) with screened HVAC units, Solar PV & access hatch
    mbCn.addBox(0, 24.22, -16.25, 31.0, 0.16, 14.8, colWarmTaupe, { groundY: 24.0 });
    // 4 Screened bronze HVAC chillers
    for (const hx of [-10.0, -4.5, 4.5, 10.0]) {
      mbCn.addBox(hx, 24.92, -18.5, 3.4, 1.24, 2.6, colCharcoal, { groundY: 24.2 });
      mbRf.addRing(hx - 0.8, 25.56, -18.5, 0.36, 0.62, 0.10, 14, colSteel, { groundY: 25.4 });
      mbRf.addRing(hx + 0.8, 25.56, -18.5, 0.36, 0.62, 0.10, 14, colSteel, { groundY: 25.4 });
    }
    // Roof hatch penthouse (capped cleanly below 25.8m)
    mbCn.addBox(0, 24.92, -11.5, 3.8, 1.26, 3.2, colIvoryConc, { groundY: 24.2 });
    mbRf.addBox(0, 25.60, -11.5, 4.0, 0.12, 3.4, colSteel, { groundY: 25.5 });
    // South-tilted warm charcoal/bronze solar PV rows on fly-tower
    for (const rx of [-9.5, 0.0, 9.5]) {
      addParametricPatch(
        poolRoof,
        8,
        4,
        (u, v) => [rx - 3.6 + u * 7.2, 24.48 + 0.42 * (1.0 - v), -14.8 + v * 2.4],
        (u) => (Math.floor(u * 8) % 2 === 0 ? colTimber : colSteel),
        { groundY: 24.2, uvScaleU: 4, uvScaleV: 2 }
      );
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-Asphalt Planters, Trees, Bollards, Masts, Benches & Totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matStoneTrim, "l118_planters_benches");
    const poolSteel = createPrimPool(grp, matDarkSteel, "l118_bollards_masts");
    const poolWood = createPrimPool(grp, matTimberWarm, "l118_bench_slats");
    const poolTrees = createPrimPool(grp, matBotanical, "l118_plaza_trees");
    const poolGlow = createPrimPool(grp, matWarmOled, "l118_plaza_luminaires");

    const mbSt = poolStone.get(6000);
    const mbBz = poolSteel.get(9000);
    const mbWd = poolWood.get(3000);
    const mbOl = poolGlow.get(6000);

    // 14 Off-Asphalt Raised Stone Tree Planters & Lush Canopy Trees (strictly inside banqueta/plaza!)
    const treeSpots = [
      [-31.5, 21.8], [-23.5, 21.8], [-14.5, 21.8], [14.5, 21.8], [23.5, 21.8], [31.5, 21.8],
      [-32.0, 9.0], [32.0, 9.0],
      [-32.0, -5.0], [32.0, -5.0],
      [-30.0, -23.0], [-18.5, -26.8], [18.5, -26.8], [30.0, -23.0],
    ];
    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz] = treeSpots[i];
      mbSt.addRing(tx, 0.16, tz, 1.15, 1.56, 0.44, 18, colWarmTaupe, { groundY: 0.16 });
      mbBz.addRing(tx, 0.60, tz, 1.12, 1.60, 0.05, 18, colCharcoal, { groundY: 0.56 });
      const foliageCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colJade : colTabachin;
      poolTrees.get(4000).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.72,
        7.8 + (i % 3) * 0.9,
        colTimber,
        foliageCol,
        {
          seed: 1180 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    // Low jade hedge beds flanking main approach (outside central X in [-5.8, +5.8]!)
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 9.8, 0.36, 22.8, 5.2, 0.42, 2.0, colWarmTaupe, { groundY: 0.16 });
      for (let h = -2; h <= 2; h++) {
        poolTrees.get(400).addSphere(sx * 9.8 + h * 0.92, 0.68, 22.8, 0.62, 0.36, 0.66, 6, 8, colFoliage, { groundY: 0.45 });
      }
    }

    // 18 Warm-Amber Illuminated Bronze Bollards framing central entrance promenade & perimeter
    const bollardPts = [
      [-5.2, 16.5], [-5.2, 19.5], [-5.2, 22.5], [5.2, 16.5], [5.2, 19.5], [5.2, 22.5],
      [-12.0, 23.8], [-19.0, 23.8], [-27.0, 23.8], [12.0, 23.8], [19.0, 23.8], [27.0, 23.8],
      [-33.6, 15.0], [-33.6, 1.5], [-33.6, -12.0], [33.6, 15.0], [33.6, 1.5], [33.6, -12.0],
    ];
    for (const [bx, bz] of bollardPts) {
      mbBz.addCylinder(bx, 0.16, bz, 0.12, 0.10, 0.78, 12, colSteel, { groundY: 0.16 });
      mbOl.addCylinder(bx, 0.94, bz, 0.095, 0.095, 0.14, 12, colAmber, { groundY: 0.90, aoStrength: 0.02 });
      mbBz.addCylinder(bx, 1.08, bz, 0.125, 0.11, 0.06, 12, colCharcoal, { groundY: 1.0 });
    }

    // 10 Twin-Arm Architectural Plaza Light Masts along Belenes Explanada
    const mastPts = [
      [-28.5, 22.8], [-19.0, 22.8], [-8.8, 22.8], [8.8, 22.8], [19.0, 22.8], [28.5, 22.8],
      [-33.4, 6.0], [33.4, 6.0], [-25.0, -25.8], [25.0, -25.8],
    ];
    for (const [mx, mz] of mastPts) {
      mbBz.addLathe(mx, 0.16, mz, [[0.24, 0], [0.22, 0.35], [0.14, 0.75], [0.095, 6.4]], 12, colSteel, { groundY: 0.16 });
      for (const arm of [-1, 1]) {
        mbBz.addBox(mx + arm * 0.56, 6.32, mz, 1.12, 0.10, 0.16, colBronze, { groundY: 6.2 });
        mbOl.addBox(mx + arm * 0.98, 6.25, mz, 0.42, 0.06, 0.22, colAmber, { groundY: 6.2, aoStrength: 0.02 });
      }
    }

    // 8 Architectural Parota-and-Concrete Explanada Benches
    const benchPts = [
      [-16.0, 19.6], [-21.5, 19.6], [16.0, 19.6], [21.5, 19.6],
      [-27.5, 19.6], [27.5, 19.6], [-32.4, 15.0], [32.4, 15.0],
    ];
    for (let i = 0; i < benchPts.length; i++) {
      const [bx, bz] = benchPts[i];
      const yaw = i >= 6 ? Math.PI * 0.5 : 0;
      mbSt.addBox(bx, 0.34, bz, 2.5, 0.36, 0.68, colIvoryConc, { yaw, groundY: 0.16 });
      mbWd.addBox(bx, 0.55, bz, 2.4, 0.08, 0.62, colTimberLight, { yaw, groundY: 0.48 });
    }

    // Twin Illuminated Auditorio Telmex Wayfinding Totems flanking plaza promenade
    for (const sx of [-1, 1]) {
      const tx = sx * 7.8;
      const tz = 19.8;
      mbSt.addBox(tx, 0.32, tz, 1.40, 0.32, 0.66, colCharcoal, { groundY: 0.16 });
      mbBz.addBox(tx, 2.24, tz, 1.18, 3.52, 0.34, colSteel, { groundY: 0.48 });
      mbOl.addBox(tx, 2.50, tz + 0.18, 0.86, 2.40, 0.04, sx < 0 ? colOrange : colAmber, { groundY: 1.2, aoStrength: 0.02 });
      mbOl.addBox(tx, 2.50, tz - 0.18, 0.86, 2.40, 0.04, sx < 0 ? colOrange : colAmber, { groundY: 1.2, aoStrength: 0.02 });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }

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
    yawDeg: entry.yawDeg ?? 0.0,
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
        widthM: 5.9,
        heightM: 5.0,
        hollowDepthM: 8.8,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL118();
