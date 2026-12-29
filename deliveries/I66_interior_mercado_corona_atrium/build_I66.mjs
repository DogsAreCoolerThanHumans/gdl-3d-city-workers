#!/usr/bin/env node
/**
 * Wave-9 Tier-S Walkable Interior Builder: I66
 * Walkable Mercado Corona Multi-Level Atrium & Stalls (Guadalajara Centro)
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
const SHARD_ID = "I66";
const BUILDER_NAME = "build_I66.mjs";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.6));
      const dirShade = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.03 : 0.96;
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

function buildI66() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I66_Walkable_Mercado_Corona_Atrium");

  // Strictly Zero-Blue Mercado Corona Contemporary Tapatio PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Arquitectonico_Corona", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTerrazzo = scene.addMaterial("Terrazo_Y_Cantera_Piso", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.48,
  });
  const matTerracotta = scene.addMaterial("Celosia_Barro_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matCopperSteel = scene.addMaterial("Acero_Y_Cobre_Cazuelas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Domo_Y_Barandal_Ambar", {
    baseColorFactor: [0.44, 0.36, 0.26, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Florerias_Cempasuchil_Y_Agave", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Iluminacion_OLED_Ambar_Corona", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.97, 0.58, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colStreet = hexToLinear("#332D29");
  const colConcrete = hexToLinear("#DED4C4");
  const colConcreteWarm = hexToLinear("#CBBBA4");
  const colTerrazzoLight = hexToLinear("#EAE0D0");
  const colTerrazzoSand = hexToLinear("#D5BE9F");
  const colCelosiaTerra = hexToLinear("#C25B38");
  const colParota = hexToLinear("#73472B");
  const colParotaGold = hexToLinear("#9D653C");
  const colSteel = hexToLinear("#282320");
  const colCopper = hexToLinear("#B66E3E");
  const colMarigold = hexToLinear("#F2A93B");
  const colCempasuchil = hexToLinear("#FF6B00");
  const colCoral = hexToLinear("#D95338");
  const colJade = hexToLinear("#2D6A4F");
  const colHerbGreen = hexToLinear("#447A53");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#F5ECDD");

  // Exact Spatial Coordinates matching manifest.entrances[0] (localX: 0, localZ: 8, side: "+Z"):
  //   Street Forecourt & 0.16m Accessible Ramp: X in [-18.0, +18.0], Z in [+8.0, +12.0], Y = 0.000..0.160 m
  //   +Z Street-Front Market Facade lies EXACTLY at Z = +8.00 m!
  //   entrance_main at (X = 0.0, Z = +8.0):
  //     -> 100% OPEN walkable portal: X in [-2.10, +2.10] (4.20m wide >= 3.0m) x Y in [0.16, 4.36] (4.20m tall >= 3.6m)!
  //     -> ZERO wall/glass/door blocking it; leads straight onto the 30m-deep multi-level market atrium (Z = +8.0 -> -22.0)!
  //   Central Triple-Height Atrium Void: X in [-9.6, +9.6], Z in [-14.8, +1.2] (centered at Z = -6.8)
  //   Level 1 Ground Floor: Y = 0.160 m | Level 2 Fondas Mezzanine: Y = 4.60 m | Level 3 Artesanias Mezzanine: Y = 8.80 m
  //   Soaring Skylight Canopy Roof: Y = 13.0..15.6 m

  const nodeMap = new Map();

  // =========================================================================
  // 1. walkable_floor_slab (Y = 0.0000 m base, +Z forecourt ramp, Ground Terrazzo, L2 & L3 Mezzanines, Helical Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const poolFloor = createPrimPool(grp, matTerrazzo, "corona_terrazzo_floors");
    const poolConc = createPrimPool(grp, matConcrete, "corona_mezzanine_slabs_stairs");
    const poolSteel = createPrimPool(grp, matCopperSteel, "corona_stair_rails");

    // Strict Y = 0.0000..0.0120 m ground anchor slab across full footprint (X: -18..+18, Z: -22..+12)
    poolConc.get(64).addBox(0, 0.006, -5.0, 36.0, 0.012, 34.0, colStreet, { groundY: 0.0 });

    // +Z Street Forecourt & Gentle Accessible Flush Threshold Ramp (X: -18..+18, Z: +8.0..+12.0)
    addParametricPatch(
      poolFloor,
      72,
      12,
      (u, v) => {
        const x = -18.0 + u * 36.0;
        const z = 12.0 - v * 4.0;
        // Central 5.2m wide ADA entry ramp & corner ramps slope smoothly from Y=0.015 at Z=12 up to Y=0.160 at Z=9.2..8.0!
        const inRamp = Math.abs(x) < 2.8 || Math.abs(x) > 15.6;
        if (z > 11.3) return [x, 0.014, z];
        if (inRamp && z > 9.3) {
          const t = clamp((11.3 - z) / 2.0, 0, 1);
          return [x, 0.014 + 0.146 * t, z];
        }
        return [x, 0.160, z];
      },
      (u, v, p) => (p[1] < 0.04 ? colStreet : ((Math.floor(u * 36) + Math.floor(v * 6)) % 2 === 0 ? colTerrazzoLight : colTerrazzoSand)),
      { groundY: 0.0, uvScaleU: 18, uvScaleV: 2 }
    );
    // Forecourt curb segments flanking the central entry ramp
    const mbCb = poolConc.get(500);
    mbCb.addBox(-9.2, 0.085, 11.28, 12.6, 0.15, 0.22, colIvory, { groundY: 0.0 });
    mbCb.addBox(9.2, 0.085, 11.28, 12.6, 0.15, 0.22, colIvory, { groundY: 0.0 });

    // Ground-Level Main Walkable Terrazzo Market Floor Slab (X: -18..+18, Z: -22..+8.0, Y = 0.160 m)
    addParametricPatch(
      poolFloor,
      72,
      60,
      (u, v) => {
        const x = -18.0 + u * 36.0;
        const z = 8.0 - v * 30.0;
        const groove = -0.002 * (Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.06 ? 1 : 0);
        return [x, 0.160 + groove, z];
      },
      (u, v, p) => {
        const dAtrium = Math.hypot(p[0], p[2] + 6.8);
        if (Math.abs(dAtrium - 5.4) < 0.45 || Math.abs(dAtrium - 2.6) < 0.35) return colCelosiaTerra;
        if (Math.abs(p[0]) < 2.2) return colIvory; // Clear central promenade runner!
        return (Math.floor(u * 36) + Math.floor(v * 30)) % 2 === 0 ? colTerrazzoLight : colTerrazzoSand;
      },
      { groundY: 0.0, uvScaleU: 18, uvScaleV: 15 }
    );

    // Level 2 (Y = 4.60 m) & Level 3 (Y = 8.80 m) Walkable Mezzanine Galleries ringing the Atrium Void!
    // Atrium Void opening: X in [-9.6, +9.6], Z in [-14.8, +1.2]
    const mbMz = poolConc.get(8000);
    const mbFl = poolFloor.get(8000);
    for (const fy of [4.60, 8.80]) {
      // North gallery (Z: -21.8..-14.8), South entrance gallery (Z: +1.2..+7.8), West & East galleries (X: ±9.6..±17.8)
      const slabs = [
        [0.0, -18.3, 35.6, 7.0],
        [0.0, 4.5, 35.6, 6.6],
        [-13.7, -6.8, 8.2, 16.0],
        [13.7, -6.8, 8.2, 16.0],
      ];
      for (const [sx, sz, sw, sd] of slabs) {
        mbMz.addBox(sx, fy - 0.18, sz, sw, 0.36, sd, colConcrete, { groundY: 0.16 });
        mbFl.addBox(sx, fy + 0.01, sz, sw - 0.1, 0.03, sd - 0.1, colTerrazzoLight, { groundY: fy });
      }
      // Sculpted Atrium Void Fascia Ring Molding
      mbMz.addBox(0.0, fy - 0.16, -14.72, 19.4, 0.44, 0.24, colIvory, { groundY: fy - 0.4 });
      mbMz.addBox(0.0, fy - 0.16, 1.12, 19.4, 0.44, 0.24, colIvory, { groundY: fy - 0.4 });
      mbMz.addBox(-9.52, fy - 0.16, -6.8, 0.24, 0.44, 16.0, colIvory, { groundY: fy - 0.4 });
      mbMz.addBox(9.52, fy - 0.16, -6.8, 0.24, 0.44, 16.0, colIvory, { groundY: fy - 0.4 });
    }

    // Twin Sculptural Helical Atrium Ramps / Curved Stair-Ramps inside NW (-6.8, -11.6) & NE (+6.8, -11.6) Atrium Corners!
    // Rising smoothly from Ground Y = 0.16 m -> Level 2 Y = 4.60 m -> Level 3 Y = 8.80 m!
    for (const side of [-1, 1]) {
      const rx = side * 6.8;
      const rz = -11.6;
      const turns = 1.5;
      const nuR = 64;
      const nvR = 5;
      const rIn = 1.15;
      const rOut = 2.75;

      poolConc.get(512).addCylinder(rx, 0.16, rz, 1.12, 1.05, 9.2, 18, colConcreteWarm, {
        flutes: 10,
        fluteDepth: 0.06,
        rings: 3,
        groundY: 0.16,
      });

      addParametricPatch(
        poolConc,
        nuR,
        nvR,
        (u, v) => {
          const ang = (side > 0 ? 1 : -1) * u * turns * TAU + (side > 0 ? 0 : Math.PI);
          const rad = rIn + v * (rOut - rIn);
          const stepRipple = 0.015 * Math.sin(u * nuR * Math.PI);
          const y = 0.18 + u * 8.62 + stepRipple;
          return [rx + rad * Math.cos(ang), y, rz + rad * Math.sin(ang)];
        },
        (u) => (Math.floor(u * 32) % 2 === 0 ? colTerrazzoLight : colTerrazzoSand),
        { groundY: 0.16, flip: side < 0, uvScaleU: 16, uvScaleV: 1.6 }
      );

      // Swept tubular copper-steel outer spiral handrail
      const railPts = [];
      for (let k = 0; k <= 48; k++) {
        const u = k / 48;
        const ang = (side > 0 ? 1 : -1) * u * turns * TAU + (side > 0 ? 0 : Math.PI);
        railPts.push([rx + rOut * Math.cos(ang), 0.18 + u * 8.62 + 1.02, rz + rOut * Math.sin(ang)]);
      }
      poolSteel.get(1500).addTube(railPts, 0.045, 7, colCopper, { groundY: 0.16 });
    }

    nodeMap.set("walkable_floor_slab", scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_structure (Fluted Atrium Columns, Ribbed Celosia Walls with 100% OPEN +Z Portal, Guardrails)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const poolConc = createPrimPool(grp, matConcrete, "corona_columns_structural_walls");
    const poolCelosia = createPrimPool(grp, matTerracotta, "corona_terracotta_celosia_facade");
    const poolSteel = createPrimPool(grp, matCopperSteel, "corona_guardrail_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "corona_atrium_balustrade_glass");

    // 16 Towering Fluted Concrete Columns supporting Mezzanines & Roof Canopy (Y = 0.16 -> 13.10 m)
    const colX = [-17.2, -9.6, 9.6, 17.2];
    const colZ = [-21.2, -14.8, 1.2, 7.6];
    const mbCol = poolConc.get(16000);
    for (const cx of colX) {
      for (const cz of colZ) {
        mbCol.addCylinder(cx, 0.16, cz, 0.44, 0.38, 12.95, 20, colConcrete, {
          flutes: 10,
          fluteDepth: 0.07,
          rings: 4,
          groundY: 0.16,
        });
        // Flared capital corbel at Y = 12.7..13.15 m
        mbCol.addLathe(
          cx,
          12.65,
          cz,
          [[0.38, 0.0], [0.56, 0.25], [0.78, 0.46], [0.78, 0.54]],
          16,
          colIvory,
          { groundY: 12.5 }
        );
      }
    }

    // +Z Street-Front Mercado Corona Ribbed Terracotta & Concrete Facade AT Z = +8.00 m!
    // CRITICAL: 100% OPEN walkable portal at X in [-2.12, +2.12], Y in [0.15, 4.38] (4.24m wide x 4.22m tall, ZERO wall!)
    // Also carve upper clerestory/gallery viewing windows so sunlight & views pour into the atrium!
    const isPlusZPortalOrWindow = (x, y) => {
      // Main walkable entrance at (localX: 0, localZ: 8): 4.24m wide x 4.22m tall -> ZERO GHOST WALL!
      if (Math.abs(x) <= 2.12 && y <= 4.38) return true;
      // Flanking ground-level open-air market colonnade bays for extra street transparency
      if ((Math.abs(x - (-6.2)) < 1.35 || Math.abs(x - 6.2) < 1.35) && y > 1.10 && y < 3.70) return true;
      // Level 2 & Level 3 panoramic atrium terrace openings overlooking Hidalgo
      if (Math.abs(x) < 7.8 && ((y > 5.75 && y < 8.10) || (y > 9.95 && y < 12.20))) return true;
      return false;
    };

    addParametricPatch(
      poolCelosia,
      90,
      36,
      (u, v) => {
        const x = -18.0 + u * 36.0;
        const y = 0.16 + v * 12.90;
        const louver = 0.09 * Math.sin(u * 36.0 * Math.PI * 2.5);
        return [x, y, 8.0 + Math.max(0, louver)];
      },
      (u, v) => {
        const y = 0.16 + v * 12.90;
        if (y < 1.10 || Math.abs(y - 4.60) < 0.30 || Math.abs(y - 8.80) < 0.30) return colConcrete;
        return Math.floor(u * 90) % 2 === 0 ? colCelosiaTerra : colParotaGold;
      },
      {
        groundY: 0.16,
        uvScaleU: 18,
        uvScaleV: 6.5,
        skipCell: (uMid, vMid) => isPlusZPortalOrWindow(-18.0 + uMid * 36.0, 0.16 + vMid * 12.90),
      }
    );

    // -Z Rear Perimeter Structural Wall (Z = -22.0) & -X/+X Side Ribbed Acoustic Market Walls (X = ±18.0)
    addParametricPatch(
      poolCelosia,
      72,
      30,
      (u, v) => {
        const x = 18.0 - u * 36.0;
        const y = 0.16 + v * 12.90;
        const rib = 0.07 * Math.sin(u * 36 * Math.PI * 2.0);
        return [x, y, -22.0 - Math.max(0, rib)];
      },
      (u, v) => (0.16 + v * 12.90 < 1.2 ? colConcrete : (v > 0.78 ? colParotaGold : colConcreteWarm)),
      {
        groundY: 0.16,
        uvScaleU: 18,
        uvScaleV: 6.5,
        skipCell: (uMid, vMid) => vMid > 0.80 && Math.abs(uMid - 0.5) < 0.38, // High clerestory daylight band
      }
    );

    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolCelosia,
        60,
        30,
        (u, v) => {
          const z = sx > 0 ? 8.0 - u * 30.0 : -22.0 + u * 30.0;
          const y = 0.16 + v * 12.90;
          const rib = 0.07 * Math.sin(u * 30 * Math.PI * 2.0);
          return [sx * (18.0 + Math.max(0, rib)), y, z];
        },
        (u, v) => {
          const y = 0.16 + v * 12.90;
          if (y < 1.2 || Math.abs(y - 4.6) < 0.28 || Math.abs(y - 8.8) < 0.28) return colConcrete;
          return Math.floor(u * 60) % 2 === 0 ? colCelosiaTerra : colConcreteWarm;
        },
        {
          groundY: 0.16,
          uvScaleU: 15,
          uvScaleV: 6.5,
          skipCell: (uMid, vMid) => vMid > 0.80 && uMid > 0.12 && uMid < 0.88, // Clerestory ventilation band
        }
      );
    }

    // Mezzanine Atrium Guardrails (Level 2 Y = 4.60 m & Level 3 Y = 8.80 m) around X in [-9.5, +9.5], Z in [-14.7, +1.1]
    const mbRl = poolSteel.get(8000);
    const mbGl = poolGlass.get(2500);
    for (const fy of [4.62, 8.82]) {
      const loop = [
        [-9.5, -14.7], [9.5, -14.7], [9.5, 1.1], [-9.5, 1.1], [-9.5, -14.7],
      ];
      for (const hOff of [0.55, 1.06]) {
        mbRl.addTube(
          loop.map(([lx, lz]) => [lx, fy + hOff, lz]),
          hOff > 0.8 ? 0.042 : 0.022,
          7,
          colSteel,
          { groundY: fy }
        );
      }
      // Warm amber laminated glass balustrade panels + steel stanchions
      mbGl.addBox(0.0, fy + 0.52, 1.10, 18.8, 0.88, 0.04, colAmber, { groundY: fy });
      mbGl.addBox(-9.50, fy + 0.52, -6.8, 0.04, 0.88, 15.6, colAmber, { groundY: fy });
      mbGl.addBox(9.50, fy + 0.52, -6.8, 0.04, 0.88, 15.6, colAmber, { groundY: fy });

      for (let x = -9.0; x <= 9.0; x += 2.25) {
        mbRl.addCylinder(x, fy, 1.10, 0.028, 0.028, 1.06, 6, colSteel, { groundY: fy, capTop: false, capBottom: false });
        mbRl.addCylinder(x, fy, -14.70, 0.028, 0.028, 1.06, 6, colSteel, { groundY: fy, capTop: false, capBottom: false });
      }
      for (let z = -14.0; z <= 0.5; z += 2.4) {
        mbRl.addCylinder(-9.50, fy, z, 0.028, 0.028, 1.06, 6, colSteel, { groundY: fy, capTop: false, capBottom: false });
        mbRl.addCylinder(9.50, fy, z, 0.028, 0.028, 1.06, 6, colSteel, { groundY: fy, capTop: false, capBottom: false });
      }
    }

    // Mercado Corona Signature Vertical Terracotta Celosia Brise-Soleil Fins across Upper +Z & Clerestory Bands!
    const mbLouv = poolCelosia.get(10000);
    for (let lx = -7.6; lx <= 7.6; lx += 0.55) {
      mbLouv.addCylinder(lx, 5.75, 8.06, 0.055, 0.055, 2.35, 6, colCelosiaTerra, { groundY: 5.7, capTop: false, capBottom: false });
      mbLouv.addCylinder(lx, 9.95, 8.06, 0.055, 0.055, 2.25, 6, colParotaGold, { groundY: 9.9, capTop: false, capBottom: false });
    }
    for (const sx of [-1, 1]) {
      for (let lz = -18.0; lz <= 4.0; lz += 0.85) {
        mbLouv.addCylinder(sx * 18.06, 10.45, lz, 0.055, 0.055, 2.30, 6, colCelosiaTerra, {
          groundY: 10.4,
          capTop: false,
          capBottom: false,
        });
      }
    }

    nodeMap.set("primary_structure", scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Monumental Open +Z Mercado Corona Street Portal at localX = 0.0, localZ = +8.0!)
  //    Clear walkable opening: X in [-2.10, +2.10] (4.20m >= 3.0m) x Y in [0.16, 4.36] (4.20m >= 3.6m)
  //    ZERO polygons inside X in [-2.00, +2.00], Y in [0.17, 4.35]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "entrance_corona_piers");
    const poolWood = createPrimPool(grp, matTerracotta, "entrance_parota_canopy");
    const poolSteel = createPrimPool(grp, matCopperSteel, "entrance_steel_marquee_doors");
    const poolGlass = createPrimPool(grp, matWarmGlass, "entrance_open_leaf_glass");
    const poolPlant = createPrimPool(grp, matBotanical, "entrance_agave_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_corona_sign_tactile");

    const fz = 8.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(4000);
    const mbSl = poolSteel.get(5000);
    const mbGl = poolGlass.get(2000);
    const mbPl = poolPlant.get(5000);
    const mbOl = poolGlow.get(4000);

    // Sculpted flanking portal piers OUTSIDE X in [-2.10, +2.10] (at X = -2.42 and X = +2.42)
    for (const side of [-1, 1]) {
      const px = side * 2.42;
      mbSt.addBox(side * 2.22, 2.28, fz + 0.05, 0.24, 4.24, 0.84, colIvory, { groundY: 0.16 });
      mbSl.addCylinder(px, 0.16, fz + 0.42, 0.30, 0.28, 4.26, 24, colCopper, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 4,
        groundY: 0.16,
      });
      // Bi-fold bronze & glass market portal doors SWUNG 90 DEGREES OPEN flush against inner jambs (X = ±2.04)!
      const dx = side * 2.04;
      mbGl.addBox(dx, 2.16, fz - 0.82, 0.05, 3.92, 1.56, colAmber, { groundY: 0.16 });
      mbSl.addBox(dx, 2.16, fz - 1.58, 0.08, 3.96, 0.08, colSteel, { groundY: 0.16 });
      mbSl.addBox(dx, 2.16, fz - 0.06, 0.08, 3.96, 0.08, colSteel, { groundY: 0.16 });
      mbSl.addCylinder(dx - side * 0.07, 1.15, fz - 1.35, 0.020, 0.020, 1.50, 8, colCopper, { groundY: 1.0 });
    }

    // Grand Cantilevered Mercado Corona Marquee Canopy strictly ABOVE Y = 4.40 m (projecting to Z = +10.6 m)!
    mbSl.addBox(0.0, 4.58, fz + 1.25, 6.40, 0.34, 2.80, colSteel, { groundY: 4.4 });
    mbWd.addBox(0.0, 4.80, fz + 1.25, 6.60, 0.14, 2.95, colParota, { groundY: 4.6 });
    for (let s = -12; s <= 12; s++) {
      mbWd.addBox(s * 0.24, 4.40, fz + 1.25, 0.11, 0.06, 2.65, colParotaGold, { groundY: 4.38 });
    }
    for (const side of [-2.42, 2.42]) {
      mbSl.addTube([[side, 4.86, fz + 2.55], [side, 6.45, fz + 0.08]], 0.030, 8, colSteel, { groundY: 4.8 });
    }

    // Iconic Backlit "MERCADO CORONA" Architectural Sign Fascia atop Canopy (Y = 5.12 m)
    mbSl.addBox(0.0, 5.14, fz + 2.58, 4.80, 0.54, 0.14, colSteel, { groundY: 4.8 });
    mbOl.addBox(0.0, 5.14, fz + 2.66, 4.52, 0.36, 0.04, colCempasuchil, { groundY: 4.8, aoStrength: 0.03 });
    for (let d = -3; d <= 3; d++) {
      mbOl.addCylinder(d * 0.78, 4.37, fz + 1.30, 0.12, 0.12, 0.03, 12, colAmber, { groundY: 4.35, aoStrength: 0.03 });
    }

    // ADA Tactile Warning Dome Strip at Street-to-Portal Ramp + Flanking Sculpted Jalisco Blue-Free Green Agave Planters!
    mbOl.addBox(0.0, 0.165, fz + 1.45, 3.80, 0.016, 0.52, colAmber, { groundY: 0.16, aoStrength: 0.06 });
    for (let ix = -7; ix <= 7; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        mbOl.addCylinder(ix * 0.24, 0.174, fz + 1.45 + iz * 0.16, 0.032, 0.022, 0.016, 8, colCempasuchil, {
          groundY: 0.16,
          capBottom: false,
        });
      }
    }

    for (const side of [-1, 1]) {
      const ax = side * 4.15;
      const az = fz + 1.55;
      mbSt.addLathe(
        ax,
        0.16,
        az,
        [[0.58, 0], [0.72, 0.48], [0.78, 0.58], [0.66, 0.58], [0.60, 0.36]],
        18,
        colCelosiaTerra,
        { groundY: 0.16 }
      );
      // Sculpted Jalisco Agave rosette (14 radiating tube leaves in warm jade-olive!)
      for (let lf = 0; lf < 14; lf++) {
        const ang = (TAU * lf) / 14;
        const tier = lf % 2 === 0 ? 1.0 : 0.72;
        mbPl.addTube(
          [
            [ax, 0.62, az],
            [ax + Math.cos(ang) * 0.38 * tier, 0.96 + (1 - tier) * 0.18, az + Math.sin(ang) * 0.38 * tier],
            [ax + Math.cos(ang) * 0.68 * tier, 1.18 + (1 - tier) * 0.24, az + Math.sin(ang) * 0.68 * tier],
          ],
          0.055,
          6,
          lf % 2 === 0 ? colJade : colHerbGreen,
          { groundY: 0.6 }
        );
      }
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy (Soaring Multi-Bay Vaulted Timber-Baffle & Skylight Atrium Canopy, Y = 13.0..15.8 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const poolVault = createPrimPool(grp, matTerracotta, "corona_vaulted_timber_canopy");
    const poolGlass = createPrimPool(grp, matWarmGlass, "corona_clerestory_skylight_domes");
    const poolTruss = createPrimPool(grp, matCopperSteel, "corona_bowstring_steel_trusses");

    // 5-Vault Undulating Acoustic Parota-Wood Canopy spanning X: -18.3..+18.3, Z: -22.3..+8.3
    addParametricPatch(
      poolVault,
      72,
      60,
      (u, v) => {
        const x = -18.3 + u * 36.6;
        const z = 8.3 - v * 30.6;
        const vaultWave = 1.65 * Math.abs(Math.sin(v * Math.PI * 5));
        const crossArch = 0.75 * Math.sin(u * Math.PI);
        return [x, 13.05 + vaultWave + crossArch, z];
      },
      (u, v) => {
        const rib = Math.floor(u * 72) % 2 === 0;
        const inSkylightBand = Math.abs(((v * 5) % 1) - 0.5) < 0.18 && u > 0.20 && u < 0.80;
        if (inSkylightBand) return colAmber;
        return rib ? colParota : colParotaGold;
      },
      { groundY: 12.8, uvScaleU: 18, uvScaleV: 15 }
    );

    // Central Raised Translucent Warm-Glass Atrium Lantern Skylight over the Void (X: -9.8..+9.8, Z: -15.0..+1.4)
    addParametricPatch(
      poolGlass,
      36,
      30,
      (u, v) => {
        const x = -9.8 + u * 19.6;
        const z = 1.4 - v * 16.4;
        const dome = 1.35 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        return [x, 14.55 + dome, z];
      },
      colAmber,
      { groundY: 14.2, uvScaleU: 10, uvScaleV: 8 }
    );

    // 7 Sweeping Bowstring Tubular Steel Arch Trusses & Diagonal Web Struts spanning X = -17.2..+17.2
    const mbTr = poolTruss.get(14000);
    const trussZ = [-21.2, -16.2, -11.2, -6.8, -2.4, 2.6, 7.6];
    for (const tz of trussZ) {
      const topChord = [];
      const botChord = [];
      const segs = 18;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const x = -17.2 + u * 34.4;
        const yTop = 13.15 + 1.45 * Math.sin(u * Math.PI);
        const yBot = 12.55 + 0.55 * Math.sin(u * Math.PI);
        topChord.push([x, yTop, tz]);
        botChord.push([x, yBot, tz]);
        if (s > 0 && s < segs) {
          mbTr.addCylinder(x, yBot, tz, 0.035, 0.035, yTop - yBot, 6, colSteel, {
            groundY: 12.5,
            capTop: false,
            capBottom: false,
          });
        }
      }
      mbTr.addTube(topChord, 0.09, 8, colSteel, { groundY: 12.5 });
      mbTr.addTube(botChord, 0.065, 7, colCopper, { groundY: 12.5 });
    }

    nodeMap.set("architectural_canopy", scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade (26 Multi-Level Mercado Corona Flower, Artisan, Talavera & Fonda Stalls!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const poolCounter = createPrimPool(grp, matTerracotta, "stall_counters_awnings");
    const poolTile = createPrimPool(grp, matTerrazzo, "stall_talavera_tops");
    const poolMetal = createPrimPool(grp, matCopperSteel, "stall_frames_cazuelas_stools");
    const poolFlora = createPrimPool(grp, matBotanical, "stall_flowers_produce_wares");

    // Helper 1: Ground-Floor Flower & Produce Stall (Floreria / Fruteria)
    const addFlowerOrProduceStall = (cx, y0, cz, yaw, idx) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
      const mbCt = poolCounter.get(400);
      const mbTl = poolTile.get(200);
      const mbMt = poolMetal.get(1500);
      const mbFl = poolFlora.get(4500);

      const stallCols = [colCelosiaTerra, colMarigold, colParotaGold, colJade];
      const mainCol = stallCols[idx % stallCols.length];

      // Stepped display counter + Talavera tile trim + 4 corner canopy posts
      mbCt.addBox(cx, y0 + 0.44, cz, 3.20, 0.88, 1.40, mainCol, { yaw, groundY: y0 });
      mbTl.addBox(cx, y0 + 0.90, cz, 3.30, 0.06, 1.50, colIvory, { yaw, groundY: y0 + 0.8 });
      for (const sx of [-1.52, 1.52]) {
        for (const sz of [-0.62, 0.62]) {
          const [px, py, pz] = toW(sx, 0, sz);
          mbMt.addCylinder(px, py, pz, 0.032, 0.032, 2.55, 6, colSteel, { groundY: y0, capTop: false, capBottom: false });
        }
      }

      // Striped Scalloped Market Awning Canopy (shared-vertex parametric patch!)
      addParametricPatch(
        poolCounter,
        14,
        4,
        (u, v) => {
          const lx = -1.68 + u * 3.36;
          const lz = -0.78 + v * 1.72;
          const ly = 2.68 - v * 0.28 + 0.04 * Math.sin(u * Math.PI * 7);
          return toW(lx, ly, lz);
        },
        (u) => (Math.floor(u * 7) % 2 === 0 ? mainCol : colIvory),
        { groundY: y0 + 2.2, uvScaleU: 3.4, uvScaleV: 1.7 }
      );

      // 6 Overflowing Flower Buckets & Blossom Clusters (Marigold, Cempasuchil, Coral Rose, Ivory!)
      const bloomCols = [colCempasuchil, colMarigold, colCoral, colIvory, colAmber];
      for (let row = 0; row < 2; row++) {
        for (let bx = -1; bx <= 1; bx++) {
          const [wx, wy, wz] = toW(bx * 0.95, 0.93 + row * 0.26, 0.25 - row * 0.52);
          mbMt.addCylinder(wx, wy, wz, 0.16, 0.21, 0.34, 10, colSteel, { groundY: wy });
          mbFl.addSphere(wx, wy + 0.38, wz, 0.28, 0.22, 0.28, 6, 8, bloomCols[(idx + bx + row + 3) % bloomCols.length], {
            groundY: wy + 0.2,
          });
          mbFl.addSphere(wx, wy + 0.28, wz, 0.32, 0.12, 0.32, 5, 7, colHerbGreen, { groundY: wy + 0.15 });
        }
      }
    };

    // Helper 2: Mezzanine Fonda Tapatia & Artisan Pottery Stall (with Copper Cazuelas & Diner Stools!)
    const addFondaOrCraftStall = (cx, y0, cz, yaw, idx, isCraft = false) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
      const mbCt = poolCounter.get(400);
      const mbTl = poolTile.get(200);
      const mbMt = poolMetal.get(2500);

      const baseCol = isCraft ? colParota : (idx % 2 === 0 ? colCelosiaTerra : colParotaGold);
      mbCt.addBox(cx, y0 + 0.48, cz, 3.40, 0.96, 1.35, baseCol, { yaw, groundY: y0 });
      mbTl.addBox(cx, y0 + 0.98, cz, 3.52, 0.06, 1.48, colTerrazzoLight, { yaw, groundY: y0 + 0.9 });

      // Overhead wooden menu / artisan header fascia
      const [hx, hy, hz] = toW(0, 2.48, 0.55);
      mbCt.addBox(hx, hy, hz, 3.50, 0.42, 0.14, colParota, { yaw, groundY: y0 + 2.2 });
      for (const sx of [-1.62, 1.62]) {
        const [px, py, pz] = toW(sx, 0, 0.55);
        mbMt.addCylinder(px, py, pz, 0.032, 0.032, 2.50, 6, colSteel, { groundY: y0, capTop: false, capBottom: false });
      }

      // 3 Hammered-Copper Cazuelas / Tlaquepaque Ceramic Jars atop Counter + 3 Fonda Diner Stools in front!
      for (const ox of [-1.05, 0.0, 1.05]) {
        const [potX, potY, potZ] = toW(ox, 1.01, -0.05);
        if (isCraft) {
          poolCounter.get(400).addLathe(
            potX,
            potY,
            potZ,
            [[0.12, 0], [0.22, 0.18], [0.18, 0.40], [0.10, 0.52], [0.14, 0.58], [0.0, 0.58]],
            14,
            ox === 0 ? colJade : colCoral,
            { groundY: potY }
          );
        } else {
          mbMt.addLathe(
            potX,
            potY,
            potZ,
            [[0.16, 0], [0.25, 0.12], [0.27, 0.22], [0.23, 0.22], [0.18, 0.06], [0.0, 0.06]],
            14,
            colCopper,
            { groundY: potY }
          );
        }

        if (!isCraft) {
          const [stX, stY, stZ] = toW(ox, 0, 1.15);
          mbMt.addCylinder(stX, stY, stZ, 0.035, 0.035, 0.62, 7, colSteel, { groundY: y0 });
          mbCt.addCylinder(stX, stY + 0.62, stZ, 0.18, 0.17, 0.06, 12, colCempasuchil, { groundY: y0 + 0.5 });
        }
      }
    };

    let sIdx = 0;
    // Ground-Floor Stalls (Y = 0.16 m) — leaving central X in [-3.2, +3.2] entrance & atrium axis 100% OPEN!
    for (const gx of [-14.2, -6.2, 6.2, 14.2]) {
      addFlowerOrProduceStall(gx, 0.16, 4.2, Math.PI, sIdx++);
    }
    for (const gz of [-17.5, -10.5, -3.5]) {
      addFlowerOrProduceStall(-14.2, 0.16, gz, Math.PI * 0.5, sIdx++);
      addFlowerOrProduceStall(14.2, 0.16, gz, -Math.PI * 0.5, sIdx++);
    }
    addFlowerOrProduceStall(-4.5, 0.16, -18.5, 0, sIdx++);
    addFlowerOrProduceStall(4.5, 0.16, -18.5, 0, sIdx++);

    // Central Atrium Artisanal Sculpted Talavera Kiosk Island at (0.0, 0.16, -6.8) (walk-around 360-deg island!)
    poolCounter.get(800).addCylinder(0.0, 0.16, -6.8, 2.05, 2.15, 0.98, 24, colCelosiaTerra, {
      flutes: 12,
      fluteDepth: 0.05,
      groundY: 0.16,
    });
    poolTile.get(400).addRing(0.0, 1.14, -6.8, 1.25, 2.25, 0.07, 24, colIvory, { groundY: 1.0 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      poolCounter.get(400).addLathe(
        1.72 * Math.cos(a),
        1.21,
        -6.8 + 1.72 * Math.sin(a),
        [[0.11, 0], [0.20, 0.18], [0.14, 0.42], [0.18, 0.50], [0.0, 0.50]],
        14,
        k % 2 === 0 ? colMarigold : colJade,
        { groundY: 1.2 }
      );
    }

    // Level 2 Fondas Tapatias Mezzanine Stalls (Y = 4.63 m)
    for (const mz of [-11.5, -6.8, -2.0]) {
      addFondaOrCraftStall(-14.6, 4.63, mz, Math.PI * 0.5, sIdx++, false);
      addFondaOrCraftStall(14.6, 4.63, mz, -Math.PI * 0.5, sIdx++, false);
    }
    for (const mx of [-11.5, -4.0, 4.0, 11.5]) {
      addFondaOrCraftStall(mx, 4.63, -19.2, 0, sIdx++, false);
    }

    // Level 3 Artesanias & Herbolaria Mezzanine Stalls (Y = 8.83 m)
    for (const mz of [-9.5, -3.5]) {
      addFondaOrCraftStall(-14.6, 8.83, mz, Math.PI * 0.5, sIdx++, true);
      addFondaOrCraftStall(14.6, 8.83, mz, -Math.PI * 0.5, sIdx++, true);
    }
    addFondaOrCraftStall(-4.5, 8.83, -19.2, 0, sIdx++, true);
    addFondaOrCraftStall(4.5, 8.83, -19.2, 0, sIdx++, true);

    // 4 Indoor Atrium Ornamental Ficus Planters flanking the Atrium Void Columns (clear of central walkway!)
    for (let ti = 0; ti < 4; ti++) {
      const [tx, tz] = [[-7.6, -2.2], [7.6, -2.2], [-7.6, -15.4], [7.6, -15.4]][ti];
      poolCounter.get(500).addLathe(
        tx,
        0.16,
        tz,
        [[0.46, 0], [0.58, 0.52], [0.64, 0.62], [0.52, 0.62], [0.48, 0.40]],
        16,
        colCelosiaTerra,
        { groundY: 0.16 }
      );
      poolFlora.get(3500).addTreeCluster(
        tx,
        0.52,
        tz,
        1,
        0.0,
        3.8,
        colParota,
        ti % 2 === 0 ? colJade : colHerbGreen,
        {
          seed: 660 + ti * 29,
          trunkSegs: 7,
          canopyLatSegs: 8,
          canopyLonSegs: 10,
          groundY: 0.5,
        }
      );
    }

    // 6 Level-2 South Gallery Fonda Dining Tables with 24 Jalisco Equipal Barrel Chairs overlooking the Atrium!
    for (const dx of [-12.0, -7.2, -2.4, 2.4, 7.2, 12.0]) {
      const dz = 4.4;
      const dy = 4.63;
      poolMetal.get(300).addCylinder(dx, dy, dz, 0.24, 0.06, 0.74, 12, colSteel, { groundY: dy });
      poolTile.get(300).addCylinder(dx, dy + 0.74, dz, 0.58, 0.58, 0.05, 16, colIvory, { groundY: dy + 0.7 });
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        const ca = (TAU * cIdx) / 4 + Math.PI * 0.25;
        const ex = dx + 0.88 * Math.cos(ca);
        const ez = dz + 0.88 * Math.sin(ca);
        poolCounter.get(400).addCylinder(ex, dy, ez, 0.24, 0.21, 0.42, 12, colParotaGold, { groundY: dy });
        poolCounter.get(400).addRing(ex, dy + 0.42, ez, 0.19, 0.25, 0.30, 12, colCoral, { groundY: dy + 0.4 });
      }
    }

    // Hanging Woven Artisan Baskets & Festive Market Garlands across Level 3 South Gallery
    for (const bx of [-11.0, -5.5, 0.0, 5.5, 11.0]) {
      poolMetal.get(150).addCylinder(bx, 11.35, 3.5, 0.014, 0.014, 1.85, 5, colSteel, { groundY: 11.0 });
      poolCounter.get(600).addLathe(
        bx,
        10.95,
        3.5,
        [[0.0, 0.0], [0.28, 0.14], [0.36, 0.38], [0.30, 0.42], [0.24, 0.18], [0.0, 0.18]],
        16,
        bx === 0 ? colMarigold : colParotaGold,
        { groundY: 10.8 }
      );
    }

    nodeMap.set("interior_furniture_or_facade", scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting (Cascading Triple-Height Atrium Chandelier, Cove Strips & Stall Pendants — Zero-Blue!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const poolGlow = createPrimPool(grp, matWarmOled, "corona_warm_oled_globes_coves");
    const poolRig = createPrimPool(grp, matCopperSteel, "corona_chandelier_cables_rings");

    const mbOl = poolGlow.get(16000);
    const mbRg = poolRig.get(10000);

    // Monumental 3-Tier Cascading Mercado Corona Atrium Chandelier centered over the Atrium Void (0.0, Y=6.8..12.2, -6.8)!
    const tiers = [
      { y: 11.2, r: 4.2, globes: 12, col: colAmber },
      { y: 9.2, r: 2.8, globes: 10, col: colCempasuchil },
      { y: 7.3, r: 1.5, globes: 8, col: colAmber },
    ];
    for (const tr of tiers) {
      mbRg.addRing(0.0, tr.y, -6.8, tr.r - 0.08, tr.r + 0.08, 0.09, 32, colCopper, { groundY: tr.y - 0.2 });
      mbOl.addRing(0.0, tr.y - 0.03, -6.8, tr.r - 0.06, tr.r + 0.06, 0.04, 32, colAmber, {
        groundY: tr.y - 0.2,
        aoStrength: 0.02,
      });
      for (let g = 0; g < tr.globes; g++) {
        const a = (TAU * g) / tr.globes;
        const gx = tr.r * Math.cos(a);
        const gz = -6.8 + tr.r * Math.sin(a);
        mbRg.addCylinder(gx, tr.y + 0.08, gz, 0.014, 0.014, 14.2 - tr.y, 5, colSteel, {
          groundY: tr.y,
          capTop: false,
          capBottom: false,
        });
        mbOl.addLathe(
          gx,
          tr.y - 0.46,
          gz,
          [[0.0, 0.0], [0.16, 0.12], [0.20, 0.28], [0.12, 0.42], [0.0, 0.46]],
          14,
          tr.col,
          { groundY: tr.y - 0.5, aoStrength: 0.02 }
        );
      }
    }

    // Continuous Warm OLED Cove Lighting Strips along Level 2 & Level 3 Atrium Void Soffits
    for (const fy of [4.36, 8.56]) {
      mbOl.addBox(0.0, fy, -14.68, 19.2, 0.05, 0.08, colAmber, { groundY: fy, aoStrength: 0.02 });
      mbOl.addBox(0.0, fy, 1.08, 19.2, 0.05, 0.08, colAmber, { groundY: fy, aoStrength: 0.02 });
      mbOl.addBox(-9.48, fy, -6.8, 0.08, 0.05, 15.8, colAmber, { groundY: fy, aoStrength: 0.02 });
      mbOl.addBox(9.48, fy, -6.8, 0.08, 0.05, 15.8, colAmber, { groundY: fy, aoStrength: 0.02 });
    }

    // Warm Suspended Market Stall Lamps across Ground & Level 2 Galleries + Forecourt Street Lanterns
    for (const fy of [3.55, 7.75]) {
      for (const lx of [-13.5, 13.5]) {
        for (const lz of [-16.5, -11.0, -5.5, 3.8]) {
          mbRg.addCylinder(lx, fy + 0.24, lz, 0.015, 0.015, 0.62, 6, colSteel, { groundY: fy });
          mbRg.addLathe(lx, fy + 0.12, lz, [[0.28, 0], [0.14, 0.16], [0.04, 0.20]], 12, colCopper, { groundY: fy });
          mbOl.addSphere(lx, fy + 0.08, lz, 0.11, 0.11, 0.11, 8, 10, colAmber, { groundY: fy, aoStrength: 0.02 });
        }
      }
    }

    // Forecourt Street Lantern Standards along Paseo Hidalgo (Z = +10.8, X = ±7.8 & ±14.8 — clear of entrance X=0!)
    for (const fx of [-14.8, -7.8, 7.8, 14.8]) {
      mbRg.addCylinder(fx, 0.16, 10.7, 0.09, 0.06, 4.4, 10, colSteel, { groundY: 0.16 });
      mbOl.addLathe(
        fx,
        4.52,
        10.7,
        [[0.08, 0], [0.22, 0.18], [0.24, 0.38], [0.10, 0.52], [0.0, 0.56]],
        14,
        colAmber,
        { groundY: 4.5, aoStrength: 0.03 }
      );
    }

    nodeMap.set("warm_oled_lighting", scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      tier: entry.tier,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const dimensionsM = entry.dimensionsM ?? {
    widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
    heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
    depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
  };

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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI66();
