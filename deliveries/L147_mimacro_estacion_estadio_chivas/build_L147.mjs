#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: L147 — Estacion Mi Macro Periferico — Estadio Chivas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Features:
 *   - Dedicated concrete Mi Macro Periferico BRT busway lanes & pedestrian approach
 *     crosswalk resting cleanly at Y = 0.000m (minY = 0.0000m)
 *   - Raised 0.160m tactile-guided forecourt & ADA ramp flowing seamlessly through
 *     100% OPEN entrance_main at exact (localX: 0.0, localZ: +8.0) (clear 4.40m W x 4.14m H)
 *     into a 32m-long walkable BRT concourse & boarding platform (> 30m unobstructed depth!)
 *   - 10 pairs of sculpted Y-branching charcoal/terracotta steel structural ribs,
 *     warm-smoke mullioned glass side screens, BRT sliding bus-docking bays & -Z bridge tower
 *   - Cantilevered gull-wing corrugated steel roof canopy & tubular space-frame trusses
 *   - 6 stainless electronic turnstiles (flanking a 3.1m wide open central ADA lane),
 *     Mi Pasaje vending kiosks, Estadio Chivas route totems, benches, bike racks & trees
 *   - Warm OLED linear soffit light troughs, amber LED arrival matrix boards & busway masts
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
  clamp,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const QUEUE_PATH = path.join(REPO_ROOT, "WORK_QUEUE.json");

function loadEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards || [];
  const found = list.find((s) => s && s.id === id);
  if (!found) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return found;
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function dot3(ax, ay, az, bx, by, bz) {
  return ax * bx + ay * by + az * bz;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function makePrimPool(grp) {
  const map = new Map();
  return (matIdx, reserveVerts = 3000) => {
    let mb = map.get(matIdx);
    if (!mb || mb.vertexCount + reserveVerts > 54000) {
      mb = grp.addPrimitive(matIdx);
      map.set(matIdx, mb);
    }
    return mb;
  };
}

function addReliefGrid(mb, origin, uVec, vVec, nVec, nu, nv, dispFn, baseRgba, opts = {}) {
  const nxSteps = Math.max(2, Math.round(nu));
  const nySteps = Math.max(2, Math.round(nv));
  const [n0x, n0y, n0z] = norm3(nVec[0], nVec[1], nVec[2]);
  const cUV = cross3(uVec[0], uVec[1], uVec[2], vVec[0], vVec[1], vVec[2]);
  const flipWinding = dot3(cUV[0], cUV[1], cUV[2], n0x, n0y, n0z) < 0;

  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
  const clampMinY = opts.clampMinY ?? null;
  const uvScaleU = opts.uvScaleU ?? Math.hypot(uVec[0], uVec[1], uVec[2]) * 0.35;
  const uvScaleV = opts.uvScaleV ?? Math.hypot(vVec[0], vVec[1], vVec[2]) * 0.35;

  const stride = nxSteps + 1;
  const posGrid = new Array((nxSteps + 1) * (nySteps + 1));
  const shadeGrid = new Array((nxSteps + 1) * (nySteps + 1));

  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const dRes = dispFn ? dispFn(u, v, i, j) : 0.0;
      const d = typeof dRes === "number" ? dRes : dRes.d;
      const cMul = typeof dRes === "number" ? 1.0 : (dRes.shade ?? 1.0);
      let px = origin[0] + u * uVec[0] + v * vVec[0] + d * n0x;
      let py = origin[1] + u * uVec[1] + v * vVec[1] + d * n0y;
      let pz = origin[2] + u * uVec[2] + v * vVec[2] + d * n0z;
      if (clampMinY !== null && py < clampMinY) py = clampMinY;
      posGrid[j * stride + i] = [px, py, pz];
      shadeGrid[j * stride + i] = cMul;
    }
  }

  const baseStart = mb.vertexCount;
  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    const jPrev = Math.max(0, j - 1);
    const jNext = Math.min(nySteps, j + 1);
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(nxSteps, i + 1);
      const p = posGrid[j * stride + i];
      const pL = posGrid[j * stride + iPrev];
      const pR = posGrid[j * stride + iNext];
      const pD = posGrid[jPrev * stride + i];
      const pU = posGrid[jNext * stride + i];

      const dux = pR[0] - pL[0], duy = pR[1] - pL[1], duz = pR[2] - pL[2];
      const dvx = pU[0] - pD[0], dvy = pU[1] - pD[1], dvz = pU[2] - pD[2];
      let [nx, ny, nz] = cross3(dux, duy, duz, dvx, dvy, dvz);
      if (flipWinding) { nx = -nx; ny = -ny; nz = -nz; }
      if (Math.hypot(nx, ny, nz) < 1e-9) { nx = n0x; ny = n0y; nz = n0z; }
      else { [nx, ny, nz] = norm3(nx, ny, nz); }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.74 : ny > 0.55 ? 1.04 : 0.96;
      const factor = clamp(groundFade * dirShade * shadeGrid[j * stride + i], 0.24, 1.12);
      const rgba = opts.colorFn
        ? shadeColor(opts.colorFn(u, v, p), factor)
        : shadeColor(baseRgba, factor);

      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV, rgba);
    }
  }

  for (let j = 0; j < nySteps; j++) {
    for (let i = 0; i < nxSteps; i++) {
      const i00 = baseStart + j * stride + i;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;
      if (flipWinding) mb.addQuad(i00, i01, i11, i10);
      else mb.addQuad(i00, i10, i11, i01);
    }
  }
}

function buildL147() {
  const entry = loadEntry("L147");
  const scene = new GltfSceneBuilder("L147_Estacion_Mi_Macro_Periferico_Estadio_Chivas");

  // Strict Zero-Blue PBR Materials (warm smoke glass, terracotta/ivory canopy, stainless steel)
  const MAT_CONCRETE = scene.addMaterial("BRT_Busway_And_Concourse_Slab", {
    roughnessFactor: 0.85,
    metallicFactor: 0.03,
  });
  const MAT_STEEL_DARK = scene.addMaterial("MiMacro_Charcoal_And_Terracotta_Steel", {
    roughnessFactor: 0.36,
    metallicFactor: 0.76,
  });
  const MAT_CANOPY_WHITE = scene.addMaterial("GullWing_Ivory_Aero_Canopy", {
    roughnessFactor: 0.42,
    metallicFactor: 0.32,
  });
  const MAT_STAINLESS = scene.addMaterial("Brushed_Stainless_Turnstiles", {
    roughnessFactor: 0.24,
    metallicFactor: 0.90,
  });
  const MAT_SMOKE_GLASS = scene.addMaterial("ZeroBlue_Warm_Smoke_Station_Glass", {
    baseColorFactor: [1.0, 0.95, 0.88, 0.38],
    roughnessFactor: 0.12,
    metallicFactor: 0.18,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const MAT_OLED = scene.addMaterial("Warm_OLED_And_Amber_Arrival_LED", {
    roughnessFactor: 0.15,
    metallicFactor: 0.05,
    emissiveFactor: [0.96, 0.64, 0.22],
  });
  const MAT_LANDSCAPE = scene.addMaterial("Periferico_Agaves_And_Primaveras", {
    roughnessFactor: 0.80,
    metallicFactor: 0.02,
  });

  // Strict Zero-Blue Guadalajara Mi Macro Periferico Palette
  const C = {
    asphalt: hexToLinear("#23201D"),
    brtConcrete: hexToLinear("#7D746B"),
    brtRedLane: hexToLinear("#8E3B2B"),
    stripeWhite: hexToLinear("#EFE6D5"),
    tactileYellow: hexToLinear("#EEB118"),
    concourseTileA: hexToLinear("#D5C9BA"),
    concourseTileB: hexToLinear("#BBAE9E"),
    curbStone: hexToLinear("#ABA092"),
    charcoalSteel: hexToLinear("#25211E"),
    mimacroOrange: hexToLinear("#EC5B1A"),
    chivasCrimson: hexToLinear("#B82921"),
    canopyIvory: hexToLinear("#EFE6D8"),
    canopySoffitWarm: hexToLinear("#DEC6A8"),
    stainless: hexToLinear("#D6CEC4"),
    parotaSeat: hexToLinear("#744425"),
    smokeGlass: hexToLinear("#B89F84"),
    oledWarm: hexToLinear("#FFD58E"),
    amberMatrix: hexToLinear("#FFA928"),
    trunk: hexToLinear("#4A3222"),
    agaveOlive: hexToLinear("#466D3D"),
    primaveraGold: hexToLinear("#E29D28"),
  };

  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1. walkable_floor_slab — Y = 0.000m BRT dedicated concrete busways +
  //    continuous Y = 0.160m forecourt & 32m-long walkable station concourse
  //    with yellow tactile boarding edges & -Z overpass stair/ramp framing!
  // =========================================================================
  {
    const pool = partGroups.walkable_floor_slab.pool;
    const mbSlab = pool(MAT_CONCRETE, 32000);

    // A) Flanking Dedicated Mi Macro BRT Busway Lanes & +Z Crosswalk Apron at Y = 0.000m
    //    Overall ground footprint: X in [-16.5, +16.5], Z in [-30.0, +17.5]
    addReliefGrid(
      mbSlab,
      [-16.5, 0.0, 17.5],
      [33.0, 0.0, 0.0],
      [0.0, 0.0, -47.5],
      [0, 1, 0],
      88,
      110,
      (u, v) => {
        const x = -16.5 + u * 33.0;
        const inBusLane = Math.abs(x) > 6.2 && Math.abs(x) < 10.6;
        const crown = 0.012 * Math.sin(Math.PI * clamp((Math.abs(x) - 6.0) / 10.5, 0, 1));
        const groove = Math.abs((v * 30) - Math.round(v * 30)) < 0.04 ? 0.003 : 0.0;
        return { d: Math.max(0.0, crown + groove), shade: inBusLane ? 1.04 : 0.94 };
      },
      C.asphalt,
      {
        clampMinY: 0.0,
        aoStrength: 0.16,
        colorFn: (u) => {
          const ax = Math.abs(-16.5 + u * 33.0);
          if (ax > 6.2 && ax < 10.4) return C.brtRedLane;
          if (ax >= 10.4 && ax < 13.8) return C.brtConcrete;
          return C.asphalt;
        },
      }
    );

    // Outer pedestrian sidewalks flanking Periferico at Y = 0.160m (X in [-16.5..-13.8] and [+13.8..+16.5])
    for (const sx of [-15.15, 15.15]) {
      mbSlab.addBox(sx, 0.08, -6.25, 2.7, 0.16, 47.5, C.concourseTileB, { skipBottom: true });
    }
    // Zebra crosswalk stripes connecting outer sidewalks to +Z station forecourt (Z = +15.6)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        mbSlab.addBox(side * (6.8 + i * 1.15), 0.014, 15.6, 0.58, 0.018, 2.8, C.stripeWhite, { skipBottom: true });
      }
    }
    // Bus-bay "SOLO MI MACRO" stopping bars
    for (const side of [-1, 1]) {
      for (const bz of [3.0, -7.0, -17.0]) {
        mbSlab.addBox(side * 8.3, 0.014, bz, 3.4, 0.018, 0.35, C.stripeWhite, { skipBottom: true });
      }
    }

    // B) Continuous Y = 0.160m Station Forecourt (Z = +8.0..+14.5) & 32m Walkable Concourse Slab (Z = -24.0..+8.0)!
    //    Includes gentle +Z ADA wheelchair ramp from Z = 14.5 (Y=0.01) to Z = 12.6 (Y=0.160)!
    addReliefGrid(
      mbSlab,
      [-5.8, 0.0, 14.5],
      [11.6, 0.0, 0.0],
      [0.0, 0.0, -38.5],
      [0, 1, 0],
      48,
      128,
      (u, v) => {
        const x = -5.8 + u * 11.6;
        const z = 14.5 - v * 38.5;
        let y = 0.160;
        if (z > 12.6) {
          const t = clamp((14.5 - z) / 1.9, 0.0, 1.0);
          y = 0.008 + 0.152 * (t * t * (3 - 2 * t));
        }
        // Raised 0.24m stepped BRT boarding kerbs along outer docking edges |x| > 4.85 (inside Z < 7.5)
        if (z < 7.6 && z > -23.6 && Math.abs(x) > 4.85) {
          y = 0.320;
        }
        // Center tactile blind-guidance rib along X = 0
        if (Math.abs(x) < 0.22) y += 0.005;
        return { d: y, shade: 1.0 };
      },
      C.concourseTileA,
      {
        clampMinY: 0.0,
        aoStrength: 0.15,
        colorFn: (u, v) => {
          const x = -5.8 + u * 11.6;
          const z = 14.5 - v * 38.5;
          if (Math.abs(x) < 0.24) return C.tactileYellow;
          if (z < 7.6 && z > -23.6 && Math.abs(x) > 4.75 && Math.abs(x) < 5.25) return C.tactileYellow;
          return ((Math.floor(u * 12) + Math.floor(v * 38)) % 2 === 0) ? C.concourseTileA : C.concourseTileB;
        },
      }
    );

    // Concourse perimeter concrete plinth wall sealing Y = 0.16..0.32m down to Y = 0.000m
    mbSlab.addBox(-5.82, 0.16, -4.75, 0.24, 0.32, 38.5, C.curbStone, { skipBottom: true });
    mbSlab.addBox(5.82, 0.16, -4.75, 0.24, 0.32, 38.5, C.curbStone, { skipBottom: true });
    mbSlab.addBox(0.0, 0.08, -24.1, 11.8, 0.16, 0.28, C.curbStone, { skipBottom: true });

    // C) North (-Z) Pedestrian Overpass Access Staircase & Switchback Ramp (Z = -24.0 .. -29.4)
    for (let st = 0; st < 22; st++) {
      const sy = 0.16 + (st + 0.5) * (4.40 / 22);
      const sz = -24.2 - st * 0.23;
      mbSlab.addBox(0.0, sy, sz, 3.4, 4.40 / 22, 0.28, C.concourseTileA);
    }
    mbSlab.addBox(0.0, 4.56, -29.2, 10.6, 0.26, 1.8, C.concourseTileB);
  }

  // =========================================================================
  // 2. entrance_main — Mi Macro Periferico Main Station Portal at exact
  //    (localX: 0.0, localZ: +8.0, side: "+Z")
  //    Required clear >= 2.8m W x 3.4m H, hollowDepthM >= 6.0m.
  //    Actual 100% OPEN unobstructed aperture: X in [-2.20, +2.20] (4.40m W),
  //    Y in [0.16, 4.30] (4.14m H!). ZERO blocking polygons for > 30m straight back!
  // =========================================================================
  {
    const pool = partGroups.entrance_main.pool;
    const mbSteel = pool(MAT_STEEL_DARK, 10000);
    const mbStainless = pool(MAT_STAINLESS, 8000);
    const mbGlow = pool(MAT_OLED, 3000);

    const cx = 0.0;
    const cz = 8.0;

    // Signature Mi Macro Terracotta-Orange & Charcoal Steel Entry Gantry Piers outside [-2.20, +2.20]
    for (const side of [-1, 1]) {
      const px = cx + side * 2.55;
      mbSteel.addBox(px, 2.75, cz + 0.10, 0.58, 5.18, 0.66, C.mimacroOrange);
      mbSteel.addBox(cx + side * 2.26, 2.23, cz + 0.08, 0.12, 4.14, 0.48, C.charcoalSteel);
      // Retracted open station glass/steel entry doors parked outside X = ±2.40..±3.80
      mbStainless.addBox(cx + side * 3.25, 2.18, cz - 0.12, 1.35, 3.96, 0.10, C.stainless);
      // Stainless ADA entrance handrails outside X = ±2.25 on the forecourt
      mbStainless.addTube([
        [cx + side * 2.35, 0.16, cz + 3.2],
        [cx + side * 2.35, 0.98, cz + 3.2],
        [cx + side * 2.35, 0.98, cz + 0.6],
        [cx + side * 2.35, 0.16, cz + 0.6],
      ], 0.026, 8, C.stainless);
    }

    // Overhead Mi Macro Station Identification Gantry Beam STRICTLY ABOVE Y = 4.30m (Y = 4.32..5.38m)
    mbSteel.addBox(cx, 4.85, cz + 0.14, 10.8, 1.06, 0.64, C.charcoalSteel);
    mbSteel.addBox(cx, 5.26, cz + 0.18, 10.9, 0.22, 0.70, C.chivasCrimson);
    mbGlow.addBox(cx, 4.78, cz + 0.48, 4.6, 0.52, 0.05, C.oledWarm);
    for (let lx = -1.6; lx <= 1.61; lx += 0.8) {
      mbGlow.addCylinder(cx + lx, 4.31, cz + 0.15, 0.09, 0.09, 0.03, 10, C.oledWarm);
    }
  }

  // =========================================================================
  // 3. primary_structure — 10 Pairs of Sculpted Y-Branching Steel Portal Ribs,
  //    Perforated Terracotta/Bronze Louvers, Warm-Smoke Glass Side Screens,
  //    BRT Sliding Bus-Docking Portals, and -Z Overpass Bridge Portal Tower!
  // =========================================================================
  {
    const pool = partGroups.primary_structure.pool;
    const mbSteel = pool(MAT_STEEL_DARK, 28000);
    const mbGlass = pool(MAT_SMOKE_GLASS, 12000);
    const mbStainless = pool(MAT_STAINLESS, 10000);

    // A) 10 Pairs of Sculpted Inclined Y-Branching Steel Columns along Z = +7.5 .. -22.5
    for (let k = 0; k < 10; k++) {
      const rz = 7.5 - k * 3.33;
      for (const s of [-1, 1]) {
        const bx = s * 5.05;
        // Lower inclined steel trunk + twin upper Y-arms supporting the gull-wing canopy!
        mbSteel.addTube([
          [bx, 0.30, rz],
          [s * 5.25, 3.35, rz],
        ], 0.16, 12, C.charcoalSteel);
        mbSteel.addTube([
          [s * 5.25, 3.35, rz],
          [s * 3.10, 5.65, rz],
          [0.0, 5.95, rz],
        ], 0.12, 10, C.charcoalSteel);
        mbSteel.addTube([
          [s * 5.25, 3.35, rz],
          [s * 7.80, 6.35, rz],
        ], 0.11, 10, C.mimacroOrange);
        // Cross-tie strut
        mbStainless.addTube([
          [s * 3.40, 5.55, rz],
          [s * 7.10, 6.15, rz],
        ], 0.045, 8, C.stainless);
      }
    }

    // B) Mullioned Zero-Blue Warm-Smoke Glass Side Screens & Open-Framed BRT Bus Boarding Bays!
    //    Along X = ±5.35, Z from +7.5 down to -22.5 (9 bays of 3.33m: bays 2, 5, 8 are BRT sliding bus doors!)
    for (let k = 0; k < 9; k++) {
      const zA = 7.5 - k * 3.33;
      const zB = zA - 3.33;
      const zMid = (zA + zB) * 0.5;
      const isBusDoor = (k === 1 || k === 4 || k === 7);

      for (const s of [-1, 1]) {
        const gx = s * 5.32;
        // Upper horizontal transom beam & Warm Terracotta Aerodynamic Louver Band (Y = 3.20..4.55m)
        mbSteel.addBox(gx, 3.18, zMid, 0.14, 0.16, 3.33, C.charcoalSteel);
        for (let lv = 0; lv < 6; lv++) {
          mbSteel.addBox(gx + s * 0.06, 3.42 + lv * 0.21, zMid, 0.18, 0.07, 3.22, C.mimacroOrange);
        }

        if (isBusDoor) {
          // Open BRT High-Capacity Bus Boarding Portal with Retracted Sliding Pocket Doors & Crimson Header!
          mbSteel.addBox(gx, 2.86, zMid, 0.22, 0.42, 3.25, C.chivasCrimson);
          mbStainless.addBox(gx - s * 0.08, 1.58, zA - 0.38, 0.08, 2.36, 0.68, C.stainless);
          mbStainless.addBox(gx - s * 0.08, 1.58, zB + 0.38, 0.08, 2.36, 0.68, C.stainless);
        } else {
          // Mullioned Warm-Smoke Tempered Glass Windscreen Panel + Stainless Waist Guardrail
          addReliefGrid(
            mbGlass,
            [gx, 0.45, zA - 0.12],
            [0.0, 0.0, -(3.09)],
            [0.0, 2.65, 0.0],
            [s, 0, 0],
            12,
            10,
            (u) => ({ d: 0.015 * Math.sin(u * Math.PI * 3), shade: 1.0 }),
            C.smokeGlass,
            { groundY: 0.16 }
          );
          mbStainless.addTube([[gx - s * 0.12, 1.05, zA - 0.15], [gx - s * 0.12, 1.05, zB + 0.15]], 0.028, 8, C.stainless);
          mbStainless.addTube([[gx - s * 0.12, 0.62, zA - 0.15], [gx - s * 0.12, 0.62, zB + 0.15]], 0.022, 8, C.stainless);
        }
      }
    }

    // C) North (-Z) Pedestrian Overpass Structural Steel Warren-Truss Bridge spanning X = -15.4 .. +15.4!
    for (const s of [-1, 1]) {
      mbSteel.addBox(s * 4.8, 5.1, -29.2, 0.65, 10.2, 0.65, C.charcoalSteel);
      mbSteel.addBox(s * 4.8, 5.1, -24.4, 0.55, 10.2, 0.55, C.mimacroOrange);
      // Outer sidewalk overpass support columns & stair towers at X = ±15.2
      mbSteel.addBox(s * 15.2, 4.1, -28.4, 0.58, 8.2, 0.58, C.charcoalSteel);
      mbSteel.addBox(s * 15.2, 4.1, -30.0, 0.58, 8.2, 0.58, C.mimacroOrange);
      mbStainless.addTube([[s * 1.65, 1.05, -24.2], [s * 1.65, 5.45, -29.1]], 0.03, 8, C.stainless);
    }
    // Overpass walkway deck & top chord spanning across both BRT lanes (X in [-15.5, +15.5], Z = -29.2)
    mbSteel.addBox(0.0, 4.62, -29.2, 31.2, 0.30, 2.10, C.charcoalSteel);
    mbSteel.addBox(0.0, 7.65, -29.2, 31.4, 0.28, 2.30, C.chivasCrimson);
    // Warren-truss diagonal tubular steel web along both sides of the pedestrian bridge!
    for (const zSide of [-28.25, -30.15]) {
      mbSteel.addTube([[-15.3, 4.75, zSide], [15.3, 4.75, zSide]], 0.08, 8, C.charcoalSteel);
      mbSteel.addTube([[-15.3, 7.52, zSide], [15.3, 7.52, zSide]], 0.08, 8, C.charcoalSteel);
      mbStainless.addTube([[-15.2, 5.75, zSide], [15.2, 5.75, zSide]], 0.032, 8, C.stainless);
      for (let bx = -15.0; bx < 15.0; bx += 2.0) {
        mbSteel.addTube([
          [bx, 4.75, zSide],
          [bx + 1.0, 7.52, zSide],
          [bx + 2.0, 4.75, zSide],
        ], 0.055, 8, C.mimacroOrange);
      }
    }
    // Glazed ADA elevator tower on -Z right side (X = +3.6, Z = -26.8)
    mbSteel.addBox(3.6, 4.9, -26.8, 2.1, 9.8, 2.1, C.charcoalSteel);
    mbGlass.addBox(3.6, 4.8, -25.7, 1.75, 8.8, 0.08, C.smokeGlass);
  }

  // =========================================================================
  // 4. architectural_canopy — Signature Cantilevered Double-Curved Gull-Wing
  //    Corrugated Steel Roof Canopy + Space-Frame Purlin Trusses!
  // =========================================================================
  {
    const pool = partGroups.architectural_canopy.pool;
    const mbTop = pool(MAT_CANOPY_WHITE, 36000);
    const mbTruss = pool(MAT_STEEL_DARK, 18000);

    // A) Gull-Wing Aerodynamic Station Canopy Shell (X in [-8.6, +8.6], Z in [-25.5, +11.4])
    const gullWingY = (x, z) => {
      const ax = Math.abs(x);
      const wing = 5.98 + 0.58 * Math.sin((Math.min(ax, 8.6) / 8.6) * Math.PI * 0.82);
      const longitudinalWave = 0.14 * Math.sin(((z + 25.5) / 36.9) * Math.PI * 3);
      return wing + longitudinalWave;
    };

    // Top corrugated ivory roof surface
    addReliefGrid(
      mbTop,
      [-8.6, 0.0, 11.4],
      [17.2, 0.0, 0.0],
      [0.0, 0.0, -36.9],
      [0, 1, 0],
      92,
      166,
      (u, v) => {
        const x = -8.6 + u * 17.2;
        const z = 11.4 - v * 36.9;
        const corr = 0.032 * Math.sin(v * Math.PI * 108);
        return { d: gullWingY(x, z) + 0.16 + corr, shade: 0.98 + 0.05 * Math.cos(u * Math.PI * 2) };
      },
      C.canopyIvory,
      { groundY: 0.16, aoStrength: 0.06 }
    );

    // Warm slatted acoustic soffit underside of the gull-wing canopy
    addReliefGrid(
      mbTop,
      [-8.5, 0.0, -25.4],
      [17.0, 0.0, 0.0],
      [0.0, 0.0, 36.7],
      [0, -1, 0],
      74,
      128,
      (u, v) => {
        const x = -8.5 + u * 17.0;
        const z = -25.4 + v * 36.7;
        const slat = Math.sin(u * Math.PI * 36) > 0.2 ? 0.04 : 0.0;
        return { d: -(gullWingY(x, z) - slat), shade: 0.96 };
      },
      C.canopySoffitWarm,
      {
        groundY: 0.16,
        aoStrength: 0.06,
        colorFn: (u) => (Math.abs(u - 0.5) > 0.43 ? C.mimacroOrange : C.canopySoffitWarm),
      }
    );

    // Longitudinal Space-Frame Steel Purlin Tubes & Diagonal X-Braces along canopy!
    for (const px of [-8.5, -5.2, -2.4, 0.0, 2.4, 5.2, 8.5]) {
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const z = 11.4 - (36.9 * k) / 24;
        pts.push([px, gullWingY(px, z) - 0.08, z]);
      }
      mbTruss.addTube(pts, px === -8.5 || px === 8.5 ? 0.095 : 0.065, 8,
        (px === -8.5 || px === 8.5) ? C.mimacroOrange : C.charcoalSteel);
    }
    for (let k = 0; k < 9; k++) {
      const zA = 7.5 - k * 3.33;
      const zB = zA - 3.33;
      for (const s of [-1, 1]) {
        mbTruss.addTube([[s * 2.4, gullWingY(2.4, zA) - 0.10, zA], [s * 5.2, gullWingY(5.2, zB) - 0.10, zB]], 0.038, 6, C.charcoalSteel);
        mbTruss.addTube([[s * 5.2, gullWingY(5.2, zA) - 0.10, zA], [s * 2.4, gullWingY(2.4, zB) - 0.10, zB]], 0.038, 6, C.charcoalSteel);
      }
    }
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — 6 Stainless Electronic Turnstiles
  //    (with 3.1m wide open central ADA lane!), Mi Pasaje Kiosks, Estadio Chivas
  //    Route Totems, Waiting Benches, Bike Racks & Periferico Agave/Tree Islands!
  // =========================================================================
  {
    const pool = partGroups.interior_furniture_or_facade.pool;
    const mbStainless = pool(MAT_STAINLESS, 18000);
    const mbDark = pool(MAT_STEEL_DARK, 12000);
    const mbPlants = pool(MAT_LANDSCAPE, 22000);

    // A) 6 Brushed-Stainless Electronic Turnstile Cabinets at Z = +4.2m
    //    Positioned at X = ±1.85, ±2.80, ±3.75 -> Central X in [-1.65, +1.65] (3.30m wide!) is 100% OPEN!
    for (const side of [-1, 1]) {
      for (const tx of [1.85, 2.80, 3.75]) {
        const px = side * tx;
        mbStainless.addBox(px, 0.66, 4.2, 0.28, 1.00, 1.32, C.stainless);
        mbStainless.addCylinder(px, 0.66, 4.86, 0.14, 0.14, 0.50, 12, C.stainless);
        mbStainless.addCylinder(px, 0.66, 3.54, 0.14, 0.14, 0.50, 12, C.stainless);
        // Retractable warm-amber flap paddle outside central lane
        if (tx > 2.0) {
          mbDark.addBox(px - side * 0.32, 0.68, 4.2, 0.34, 0.56, 0.04, C.mimacroOrange);
        }
      }

      // B) 2 Mi Pasaje Touchscreen Ticket-Vending Kiosks just inside forecourt (X = ±4.15, Z = +6.4)
      mbDark.addBox(side * 4.15, 1.12, 6.4, 0.86, 1.92, 0.62, C.charcoalSteel);
      mbDark.addBox(side * 4.15, 2.02, 6.4, 0.90, 0.18, 0.68, C.mimacroOrange);

      // C) 3 Pairs of Illuminated Double-Sided Estadio Chivas / Periferico Wayfinding Totems (X = ±2.55)
      for (const wz of [-2.0, -10.0, -18.0]) {
        mbDark.addBox(side * 2.55, 1.36, wz, 0.22, 2.40, 0.95, C.charcoalSteel);
        mbDark.addBox(side * 2.55, 2.46, wz, 0.26, 0.22, 1.00, C.chivasCrimson);
      }

      // D) 8 Ergonomic Perforated Stainless & Parota Concourse Waiting Benches (X = ±3.45)
      for (const bz of [0.8, -5.8, -13.8, -20.8]) {
        mbStainless.addBox(side * 3.45, 0.56, bz, 0.58, 0.07, 2.40, C.parotaSeat);
        mbStainless.addBox(side * 3.45 + side * 0.24, 0.84, bz, 0.07, 0.48, 2.40, C.parotaSeat);
        mbStainless.addCylinder(side * 3.45, 0.16, bz - 0.95, 0.08, 0.06, 0.38, 10, C.stainless);
        mbStainless.addCylinder(side * 3.45, 0.16, bz + 0.95, 0.08, 0.06, 0.38, 10, C.stainless);
      }

      // E) Curved MiBici / Cyclist Parking Racks on +Z Forecourt Wings (X = ±4.5, Z = +11.2)
      for (let r = 0; r < 4; r++) {
        const rz = 10.2 + r * 0.78;
        mbStainless.addTube([
          [side * 4.2, 0.16, rz],
          [side * 4.2, 0.86, rz],
          [side * 4.9, 0.86, rz],
          [side * 4.9, 0.16, rz],
        ], 0.028, 8, C.stainless);
      }

      // F) Landscaped Periferico Planter Islands with Sculpted Jalisco Agave Rosettes & Primavera Trees!
      for (const [tz, seed] of [[11.0, 211], [-4.0, 311], [-19.0, 411]]) {
        const px = side * 14.9;
        mbDark.addRing(px, 0.16, tz, 0.62, 0.88, 0.28, 12, C.curbStone);
        mbPlants.addTreeCluster(px, 0.20, tz, 1, 0.5, 7.2, C.trunk,
          seed === 311 ? C.agaveOlive : C.primaveraGold, {
            seed: seed + (side > 0 ? 50 : 0),
            trunkSegs: 8,
            canopyLatSegs: 6,
            canopyLonSegs: 9,
            groundY: 0.16,
          });
        // Sculpted Jalisco Blue-Free Olive Agave Rosette next to each tree planter!
        const ax = px, az = tz + 2.6;
        mbDark.addRing(ax, 0.16, az, 0.42, 0.58, 0.22, 10, C.curbStone);
        for (let leaf = 0; leaf < 12; leaf++) {
          const la = (Math.PI * 2 * leaf) / 12;
          const tier = (leaf % 2 === 0) ? 0.68 : 0.46;
          mbPlants.addTube([
            [ax, 0.26, az],
            [ax + Math.cos(la) * 0.34, 0.48 + tier * 0.25, az + Math.sin(la) * 0.34],
            [ax + Math.cos(la) * 0.62, 0.42 + tier * 0.45, az + Math.sin(la) * 0.62],
          ], 0.042, 5, C.agaveOlive);
        }
      }
    }
  }

  // =========================================================================
  // 6. warm_oled_lighting — Continuous 32m Suspended Warm-OLED Linear Troughs,
  //    Amber Next-Bus Matrix Boards, Rib Accent Strips & Busway Masts!
  // =========================================================================
  {
    const pool = partGroups.warm_oled_lighting.pool;
    const mbHousing = pool(MAT_STEEL_DARK, 8000);
    const mbGlow = pool(MAT_OLED, 10000);

    // A) Twin 32m-Long Suspended Linear Warm-OLED Concourse Light Troughs (X = ±2.05, Y = 5.28m)
    for (const side of [-1, 1]) {
      const lx = side * 2.05;
      mbHousing.addBox(lx, 5.34, -7.5, 0.18, 0.10, 32.0, C.charcoalSteel);
      mbGlow.addBox(lx, 5.27, -7.5, 0.14, 0.05, 31.8, C.oledWarm);
      for (let z = 7.0; z >= -22.0; z -= 4.8) {
        mbHousing.addCylinder(lx, 5.38, z, 0.015, 0.015, 0.72, 6, C.charcoalSteel);
      }
    }

    // B) 4 Overhead Amber Digital Next-Bus Arrival Matrix Boards (hung at Y = 4.68m, well above 4.30m portal!)
    for (const mz of [2.5, -6.5, -15.5]) {
      mbHousing.addBox(0.0, 4.72, mz, 2.50, 0.46, 0.18, C.charcoalSteel);
      mbGlow.addBox(0.0, 4.72, mz + 0.10, 2.34, 0.32, 0.03, C.amberMatrix);
      mbGlow.addBox(0.0, 4.72, mz - 0.10, 2.34, 0.32, 0.03, C.amberMatrix);
    }

    // C) Turnstile Card-Reader Warm Amber Domes, Totem Backlights & 6 BRT Busway Luminaire Masts
    for (const side of [-1, 1]) {
      for (const tx of [1.85, 2.80, 3.75]) {
        mbGlow.addSphere(side * tx, 1.18, 4.86, 0.075, 0.03, 0.075, 6, 10, C.amberMatrix);
      }
      mbGlow.addBox(side * 4.15, 1.38, 6.72, 0.56, 0.68, 0.03, C.oledWarm);
      for (const wz of [-2.0, -10.0, -18.0]) {
        mbGlow.addBox(side * 2.55, 1.42, wz + 0.01, 0.24, 1.45, 0.76, C.oledWarm);
      }
      for (const pz of [14.5, -2.0, -18.0]) {
        const mx = side * 14.2;
        mbHousing.addLathe(mx, 0.16, pz, [[0.18, 0], [0.14, 0.35], [0.09, 6.2], [0.07, 6.5]], 10, C.charcoalSteel);
        mbHousing.addTube([[mx, 6.3, pz], [mx - side * 1.4, 6.65, pz]], 0.045, 8, C.charcoalSteel);
        mbGlow.addSphere(mx - side * 1.4, 6.58, pz, 0.28, 0.09, 0.18, 6, 10, C.oledWarm);
      }
    }
  }

  // Register required child nodes + L147_Root
  const childIndices = [];
  for (const partName of entry.requiredParts) {
    const idx = scene.addNode({
      name: partName,
      mesh: partGroups[partName].grp.index,
    });
    childIndices.push(idx);
  }
  scene.addNode({
    name: `${entry.id}_Root`,
    children: childIndices,
    isRoot: true,
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined
      ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg }
      : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0
      ? { entrances: entry.entrances }
      : {}),
    stats,
  };

  fs.writeFileSync(
    path.join(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.nodes} nodes | ${stats.kb} KB | bboxY=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}]`
  );
}

buildL147();
