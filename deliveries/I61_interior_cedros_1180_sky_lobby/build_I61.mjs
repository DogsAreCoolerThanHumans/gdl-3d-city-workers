#!/usr/bin/env node
/**
 * Wave-9 Tier-S Walkable Interior Builder: I61
 * Walkable Sky-Lobby & Rooftop Lounge — Ciudad Granja Tower (Cedros 1180, Zapopan)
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
const SHARD_ID = "I61";
const BUILDER_NAME = "build_I61.mjs";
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

function buildI61() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I61_Cedros_1180_Sky_Lobby_Lounge");

  // Strictly Zero-Blue Ciudad Granja Luxury Tower Sky-Lobby & Rooftop Lounge PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Pulido_Cedros1180", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matBasaltConcrete = scene.addMaterial("Concreto_Y_Recinto_Granja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matParotaLeather = scene.addMaterial("Parota_Y_Piel_Cognac", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.52,
    doubleSided: true,
  });
  const matBrushedBronze = scene.addMaterial("Bronce_Cepillado_Y_Acero_Negro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matAmberGlass = scene.addMaterial("Cristal_Panoramico_Ambar", {
    baseColorFactor: [0.40, 0.33, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jardines_Aereos_Ciudad_Granja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Iluminacion_Onyx_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.59, 0.15],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette
  const colCobble = hexToLinear("#38312C");
  const colCobbleWarm = hexToLinear("#4E433B");
  const colTravertine = hexToLinear("#EFE6D8");
  const colTravertineGold = hexToLinear("#DBC6A8");
  const colBasalt = hexToLinear("#453F3B");
  const colParota = hexToLinear("#6C4227");
  const colParotaLight = hexToLinear("#965E39");
  const colCognacLeather = hexToLinear("#B65B32");
  const colTerracotta = hexToLinear("#C45D3A");
  const colBronze = hexToLinear("#A57544");
  const colSteelDark = hexToLinear("#231F1C");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#478058");
  const colPrimavera = hexToLinear("#F0AD3A");
  const colAmber = hexToLinear("#FFB74D");
  const colFireOrange = hexToLinear("#FF6B00");

  // Exact Spatial Coordinates matching manifest.entrances[0] (localX: 0, localZ: 8, side: "+Z"):
  //   Ciudad Granja Cobblestone Porte-Cochere & 0.16m Arrival Ramp: X in [-17..+17], Z in [+8.0..+12.0], minY = 0.0000 m
  //   +Z Main Tower Lobby Facade sits EXACTLY at Z = +8.00 m!
  //   entrance_main at (localX = 0.0, localZ = +8.0):
  //     -> 100% OPEN walkable luxury lobby portal: X in [-2.05, +2.05] (4.10m wide >= 2.8m) x Y in [0.16, 4.26] (4.10m tall >= 3.4m)
  //     -> ZERO wall/glass/door blocking it; leads straight onto the 28m-deep triple-level atrium & sky-lounge (Z = +8.0 -> -20.0)!
  //   Level 1 Arrival Atrium & Concierge Lounge: Y = 0.160 m
  //   Level 2 Co-Working & Executive Sky-Lobby Mezzanine: Y = 4.80 m
  //   Level 3 Panoramic Rooftop Cocktail & Fire-Pit Lounge: Y = 9.20 m
  //   Sculptural Diagrid Oculus Timber-Steel Sky-Canopy: Y = 13.4..16.2 m

  const nodeMap = new Map();

  // =========================================================================
  // 1. walkable_floor_slab (Y = 0.0000 m base, +Z arrival ramp, L1 Travertine Lobby, L2 Sky-Lobby, L3 Rooftop Deck, Helical Stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const poolTrav = createPrimPool(grp, matTravertine, "cedros_travertine_slabs");
    const poolWood = createPrimPool(grp, matParotaLeather, "cedros_parota_terrace_decks");
    const poolStone = createPrimPool(grp, matBasaltConcrete, "cedros_forecourt_cobble");
    const poolBronze = createPrimPool(grp, matBrushedBronze, "cedros_stair_handrails");

    // Strict Y = 0.0000..0.0120 m ground foundation plate (X: -17..+17, Z: -20..+12)
    poolStone.get(64).addBox(0, 0.006, -4.0, 34.0, 0.012, 32.0, colCobble, { groundY: 0.0 });

    // +Z Ciudad Granja Cobblestone Porte-Cochere & Flush Travertine ADA Arrival Ramp (Z: +8.0..+12.0)
    addParametricPatch(
      poolStone,
      68,
      12,
      (u, v) => {
        const x = -17.0 + u * 34.0;
        const z = 12.0 - v * 4.0;
        const inRamp = Math.abs(x) < 3.0 || Math.abs(x) > 14.5;
        if (z > 11.2) {
          const cobble = 0.008 * Math.abs(Math.sin(u * Math.PI * 68) * Math.sin(v * Math.PI * 12));
          return [x, 0.012 + cobble, z];
        }
        if (inRamp && z > 9.2) {
          const t = clamp((11.2 - z) / 2.0, 0, 1);
          return [x, 0.014 + 0.146 * t, z];
        }
        return [x, 0.160, z];
      },
      (u, v, p) => (p[1] < 0.04 ? ((Math.floor(u * 68) + Math.floor(v * 12)) % 2 === 0 ? colCobble : colCobbleWarm) : colTravertine),
      { groundY: 0.0, uvScaleU: 17, uvScaleV: 2 }
    );
    const mbCb = poolTrav.get(400);
    mbCb.addBox(-8.8, 0.085, 11.18, 11.4, 0.15, 0.22, colTravertine, { groundY: 0.0 });
    mbCb.addBox(8.8, 0.085, 11.18, 11.4, 0.15, 0.22, colTravertine, { groundY: 0.0 });

    // Level 1 Ground Walkable Book-Matched Travertine & Parota Atrium Floor (X: -17..+17, Z: -20..+8.0, Y = 0.160 m)
    addParametricPatch(
      poolTrav,
      68,
      56,
      (u, v) => {
        const x = -17.0 + u * 34.0;
        const z = 8.0 - v * 28.0;
        return [x, 0.160, z];
      },
      (u, v, p) => {
        const rCenter = Math.hypot(p[0], p[2] + 6.0);
        if (Math.abs(rCenter - 4.8) < 0.35) return colBronze;
        if (rCenter < 4.45 && Math.abs(p[0]) > 2.1) return colParota;
        return (Math.floor(u * 17) + Math.floor(v * 14)) % 2 === 0 ? colTravertine : colTravertineGold;
      },
      { groundY: 0.0, uvScaleU: 17, uvScaleV: 14 }
    );

    // Level 2 Sky-Lobby Mezzanine (Y = 4.80 m) & Level 3 Panoramic Rooftop Lounge Deck (Y = 9.20 m)
    // Central Triple-Height Oculus Void: X in [-8.8, +8.8], Z in [-13.2, +1.2]
    const mbTr = poolTrav.get(6000);
    const mbWd = poolWood.get(6000);
    for (const [fy, isRoofLounge] of [[4.80, false], [9.20, true]]) {
      const slabs = [
        [0.0, -16.6, 33.6, 6.8],
        [0.0, 4.5, 33.6, 6.6],
        [-12.8, -6.0, 8.0, 14.4],
        [12.8, -6.0, 8.0, 14.4],
      ];
      for (const [sx, sz, sw, sd] of slabs) {
        mbTr.addBox(sx, fy - 0.18, sz, sw, 0.36, sd, colTravertine, { groundY: 0.16 });
        if (isRoofLounge) {
          mbWd.addBox(sx, fy + 0.02, sz, sw - 0.16, 0.04, sd - 0.16, colParota, { groundY: fy });
        } else {
          mbTr.addBox(sx, fy + 0.01, sz, sw - 0.12, 0.03, sd - 0.12, colTravertineGold, { groundY: fy });
        }
      }
      // Sculptural Panoramic Viewing Bridge spanning across the Atrium Void on Level 3 (Z = -6.0, X: -8.8..+8.8)!
      if (isRoofLounge) {
        mbTr.addBox(0.0, fy - 0.14, -6.0, 17.6, 0.28, 3.6, colTravertine, { groundY: fy - 0.3 });
        mbWd.addBox(0.0, fy + 0.02, -6.0, 17.4, 0.04, 3.4, colParotaLight, { groundY: fy });
      }
    }

    // Twin Sweeping Floating-Parota & Brushed-Bronze Helical Feature Staircases at X = ±6.4, Z = -10.2!
    for (const side of [-1, 1]) {
      const rx = side * 6.4;
      const rz = -10.2;
      const turns = 1.55;
      const nuS = 64;
      const nvS = 5;
      const rIn = 1.10;
      const rOut = 2.65;

      poolStone.get(512).addCylinder(rx, 0.16, rz, 1.06, 0.98, 9.5, 18, colBasalt, {
        flutes: 12,
        fluteDepth: 0.06,
        rings: 3,
        groundY: 0.16,
      });

      addParametricPatch(
        poolWood,
        nuS,
        nvS,
        (u, v) => {
          const ang = (side > 0 ? 1 : -1) * u * turns * TAU + (side > 0 ? 0 : Math.PI);
          const rad = rIn + v * (rOut - rIn);
          const step = 0.018 * Math.sin(u * nuS * Math.PI);
          return [rx + rad * Math.cos(ang), 0.18 + u * 9.02 + step, rz + rad * Math.sin(ang)];
        },
        (u) => (Math.floor(u * 32) % 2 === 0 ? colParota : colParotaLight),
        { groundY: 0.16, flip: side < 0, uvScaleU: 16, uvScaleV: 1.6 }
      );

      const railPts = [];
      for (let k = 0; k <= 48; k++) {
        const u = k / 48;
        const ang = (side > 0 ? 1 : -1) * u * turns * TAU + (side > 0 ? 0 : Math.PI);
        railPts.push([rx + rOut * Math.cos(ang), 0.18 + u * 9.02 + 1.04, rz + rOut * Math.sin(ang)]);
      }
      poolBronze.get(1500).addTube(railPts, 0.045, 7, colBronze, { groundY: 0.16 });
    }

    nodeMap.set("walkable_floor_slab", scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_structure (Fluted Tower Mega-Columns, Curtain Mullions, 100% OPEN +Z Portal, Elevator Core, Balustrades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const poolStone = createPrimPool(grp, matBasaltConcrete, "cedros_structural_core_columns");
    const poolTrav = createPrimPool(grp, matTravertine, "cedros_facade_fins");
    const poolBronze = createPrimPool(grp, matBrushedBronze, "cedros_mullions_elevator_doors");
    const poolGlass = createPrimPool(grp, matAmberGlass, "cedros_curtain_balustrades");

    // 12 Soaring Fluted Architectural Tower Mega-Columns (Y = 0.16 -> 13.6 m)
    const mbCol = poolTrav.get(14000);
    for (const cx of [-16.2, -8.8, 8.8, 16.2]) {
      for (const cz of [-19.2, -6.0, 7.6]) {
        mbCol.addCylinder(cx, 0.16, cz, 0.46, 0.40, 13.45, 22, colTravertine, {
          flutes: 12,
          fluteDepth: 0.07,
          rings: 4,
          groundY: 0.16,
        });
      }
    }

    // +Z Street-Front Tower Podium Facade AT Z = +8.00 m!
    // CRITICAL: 100% OPEN walkable lobby portal at X in [-2.08, +2.08], Y in [0.15, 4.28] (4.16m wide x 4.12m tall, ZERO wall!)
    // Open upper rooftop sky-lounge panoramic terrace apertures on L2 & L3!
    const isPlusZOpen = (x, y) => {
      if (Math.abs(x) <= 2.08 && y <= 4.28) return true; // Main walkable entrance at (0, +8.0) -> ZERO GHOST WALL!
      if (Math.abs(x) < 12.5 && ((y > 5.90 && y < 8.40) || (y > 10.25 && y < 13.00))) return true;
      return false;
    };

    addParametricPatch(
      poolStone,
      84,
      36,
      (u, v) => {
        const x = -17.0 + u * 34.0;
        const y = 0.16 + v * 13.30;
        const flute = 0.08 * Math.sin(u * 34 * Math.PI * 2.0);
        return [x, y, 8.0 + Math.max(0, flute)];
      },
      (u, v) => {
        const y = 0.16 + v * 13.30;
        if (y < 1.05) return colBasalt;
        if (Math.abs(y - 4.80) < 0.35 || Math.abs(y - 9.20) < 0.35) return colTravertine;
        return Math.floor(u * 68) % 2 === 0 ? colTravertineGold : colTravertine;
      },
      {
        groundY: 0.16,
        uvScaleU: 17,
        uvScaleV: 6.6,
        skipCell: (uMid, vMid) => isPlusZOpen(-17.0 + uMid * 34.0, 0.16 + vMid * 13.30),
      }
    );

    // -Z Rear Structural Tower Elevator Core Wall (Z = -20.0) with 4 Brushed-Bronze High-Speed Elevator Portals!
    addParametricPatch(
      poolStone,
      68,
      32,
      (u, v) => [17.0 - u * 34.0, 0.16 + v * 13.30, -20.0 - 0.05 * Math.abs(Math.sin(u * 34 * Math.PI))],
      (u, v) => (0.16 + v * 13.30 < 1.1 ? colBasalt : colTravertine),
      { groundY: 0.16, uvScaleU: 17, uvScaleV: 6.6 }
    );

    const mbBz = poolBronze.get(12000);
    for (const fy of [0.16, 4.80, 9.20]) {
      for (const ex of [-5.4, -1.8, 1.8, 5.4]) {
        mbBz.addBox(ex, fy + 1.35, -19.78, 1.55, 2.55, 0.18, colBronze, { groundY: fy });
        mbBz.addBox(ex, fy + 1.32, -19.66, 1.24, 2.38, 0.06, colSteelDark, { groundY: fy });
        mbBz.addBox(ex, fy + 1.32, -19.62, 0.04, 2.38, 0.04, colBronze, { groundY: fy });
      }
    }

    // -X and +X Panoramic Slatted Brise-Soleil Tower Side Walls (X = ±17.0, open upper sky-lounge views!)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolStone,
        56,
        30,
        (u, v) => {
          const z = sx > 0 ? 8.0 - u * 28.0 : -20.0 + u * 28.0;
          const y = 0.16 + v * 13.30;
          return [sx * (17.0 + 0.06 * Math.abs(Math.sin(u * 28 * Math.PI))), y, z];
        },
        (u, v) => (0.16 + v * 13.30 < 1.1 ? colBasalt : colTravertineGold),
        {
          groundY: 0.16,
          uvScaleU: 14,
          uvScaleV: 6.6,
          skipCell: (uMid, vMid) => {
            const y = 0.16 + vMid * 13.30;
            return uMid > 0.14 && uMid < 0.86 && ((y > 5.90 && y < 8.40) || (y > 10.25 && y < 13.00));
          },
        }
      );

      // Vertical architectural bronze louvers across the panoramic side & front openings
      for (let lz = -15.5; lz <= 3.5; lz += 0.90) {
        mbBz.addCylinder(sx * 17.05, 5.90, lz, 0.045, 0.045, 2.50, 6, colBronze, { groundY: 5.8, capTop: false, capBottom: false });
        mbBz.addCylinder(sx * 17.05, 10.25, lz, 0.045, 0.045, 2.75, 6, colBronze, { groundY: 10.2, capTop: false, capBottom: false });
      }
    }
    for (let lx = -12.0; lx <= 12.0; lx += 0.80) {
      mbBz.addCylinder(lx, 5.90, 8.06, 0.045, 0.045, 2.50, 6, colBronze, { groundY: 5.8, capTop: false, capBottom: false });
    }

    // Atrium Void & Level 3 Skybridge Glass-and-Bronze Guardrails
    const mbGl = poolGlass.get(3000);
    for (const fy of [4.82, 9.22]) {
      const loop = [[-8.7, -13.1], [8.7, -13.1], [8.7, 1.1], [-8.7, 1.1], [-8.7, -13.1]];
      mbBz.addTube(loop.map(([lx, lz]) => [lx, fy + 1.06, lz]), 0.040, 7, colBronze, { groundY: fy });
      mbGl.addBox(0.0, fy + 0.52, 1.10, 17.2, 0.90, 0.04, colAmber, { groundY: fy });
      mbGl.addBox(-8.70, fy + 0.52, -6.0, 0.04, 0.90, 14.0, colAmber, { groundY: fy });
      mbGl.addBox(8.70, fy + 0.52, -6.0, 0.04, 0.90, 14.0, colAmber, { groundY: fy });
    }
    // Level 3 Skybridge side guardrails
    for (const sz of [-7.75, -4.25]) {
      mbBz.addTube([[-8.7, 10.28, sz], [8.7, 10.28, sz]], 0.038, 7, colBronze, { groundY: 9.2 });
      mbGl.addBox(0.0, 9.74, sz, 17.2, 0.90, 0.04, colAmber, { groundY: 9.2 });
    }

    nodeMap.set("primary_structure", scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open +Z Cedros 1180 Porte-Cochere Luxury Portal at localX = 0.0, localZ = +8.0!)
  //    Clear walkable opening: X in [-2.05, +2.05] (4.10m >= 2.8m) x Y in [0.16, 4.26] (4.10m >= 3.4m)
  //    ZERO polygons inside X in [-1.95, +1.95], Y in [0.17, 4.25]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matTravertine, "cedros_portal_piers");
    const poolWood = createPrimPool(grp, matParotaLeather, "cedros_porte_cochere_soffit");
    const poolBronze = createPrimPool(grp, matBrushedBronze, "cedros_porte_cochere_doors");
    const poolGlass = createPrimPool(grp, matAmberGlass, "cedros_open_pivot_glass");
    const poolPlant = createPrimPool(grp, matBotanical, "cedros_entry_bonsai_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "cedros_1180_totem_glow");

    const fz = 8.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3500);
    const mbBz = poolBronze.get(5000);
    const mbGl = poolGlass.get(2000);
    const mbPl = poolPlant.get(5000);
    const mbOl = poolGlow.get(3500);

    // Flanking Fluted Travertine & Brushed-Bronze Jamb Columns OUTSIDE X in [-2.05, +2.05] (X = ±2.36)
    for (const side of [-1, 1]) {
      const px = side * 2.36;
      mbSt.addBox(side * 2.16, 2.22, fz + 0.04, 0.22, 4.12, 0.80, colTravertine, { groundY: 0.16 });
      mbBz.addCylinder(px, 0.16, fz + 0.42, 0.28, 0.26, 4.16, 22, colBronze, {
        flutes: 12,
        fluteDepth: 0.07,
        rings: 4,
        groundY: 0.16,
      });

      // Monumental Bronze-and-Glass Pivot Doors SWUNG 90 DEGREES OPEN flush against inner jambs (X = ±1.98)!
      const dx = side * 1.98;
      mbGl.addBox(dx, 2.12, fz - 0.80, 0.05, 3.84, 1.52, colAmber, { groundY: 0.16 });
      mbBz.addBox(dx, 2.12, fz - 1.54, 0.08, 3.88, 0.08, colBronze, { groundY: 0.16 });
      mbBz.addCylinder(dx - side * 0.07, 1.15, fz - 1.30, 0.020, 0.020, 1.60, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Porte-Cochere Canopy strictly ABOVE Y = 4.30 m (projecting to Z = +10.9 m)!
    mbBz.addBox(0.0, 4.48, fz + 1.40, 6.80, 0.32, 3.10, colSteelDark, { groundY: 4.3 });
    mbWd.addBox(0.0, 4.70, fz + 1.40, 7.00, 0.14, 3.25, colParota, { groundY: 4.5 });
    for (let s = -13; s <= 13; s++) {
      mbWd.addBox(s * 0.24, 4.30, fz + 1.40, 0.10, 0.05, 2.95, colParotaLight, { groundY: 4.28 });
    }
    mbBz.addBox(0.0, 5.02, fz + 2.92, 4.60, 0.48, 0.12, colSteelDark, { groundY: 4.7 });
    mbOl.addBox(0.0, 5.02, fz + 2.99, 4.32, 0.30, 0.04, colAmber, { groundY: 4.7, aoStrength: 0.02 });

    // ADA Tactile Brass Warning Domes + Flanking Sculpted Basalt Planter Basins with Architectural Olive/Ficus Trees!
    mbOl.addBox(0.0, 0.165, fz + 1.50, 3.60, 0.015, 0.50, colAmber, { groundY: 0.16, aoStrength: 0.05 });
    for (let ix = -6; ix <= 6; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        mbOl.addCylinder(ix * 0.26, 0.174, fz + 1.50 + iz * 0.15, 0.032, 0.022, 0.016, 8, colFireOrange, {
          groundY: 0.16,
          capBottom: false,
        });
      }
    }

    for (const side of [-1, 1]) {
      const bx = side * 4.60;
      const bz = fz + 1.65;
      mbSt.addBox(bx, 0.42, bz, 2.10, 0.52, 1.40, colBasalt, { groundY: 0.16 });
      mbOl.addBox(bx, 0.19, bz + 0.72, 1.90, 0.04, 0.04, colAmber, { groundY: 0.16, aoStrength: 0.03 });
      mbPl.addTreeCluster(bx, 0.65, bz, 1, 0.0, 3.4, colParota, side < 0 ? colPrimavera : colFoliage, {
        seed: 1180 + (side > 0 ? 37 : 0),
        trunkSegs: 7,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: 0.6,
      });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy (Sculptural Diagrid Parota-Timber & Bronze Oculus Sky-Canopy, Y = 13.4..16.2 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const poolShell = createPrimPool(grp, matParotaLeather, "cedros_diagrid_timber_canopy");
    const poolBronze = createPrimPool(grp, matBrushedBronze, "cedros_diagrid_ribs");
    const poolGlass = createPrimPool(grp, matAmberGlass, "cedros_oculus_skylight_dome");

    // Sweeping Doubly-Curved Parota-Slat Sky-Canopy with Central Elliptical Oculus Cutout!
    addParametricPatch(
      poolShell,
      72,
      60,
      (u, v) => {
        const x = -17.4 + u * 34.8;
        const z = 8.4 - v * 28.8;
        const archX = 1.45 * Math.sin(u * Math.PI);
        const archZ = 0.95 * Math.sin(v * Math.PI);
        const ripple = 0.12 * Math.sin(u * Math.PI * 12) * Math.sin(v * Math.PI * 10);
        return [x, 13.45 + archX + archZ + ripple, z];
      },
      (u, v) => ((Math.floor(u * 36) + Math.floor(v * 30)) % 2 === 0 ? colParota : colParotaLight),
      {
        groundY: 13.2,
        uvScaleU: 17,
        uvScaleV: 14,
        skipCell: (uMid, vMid) => {
          const x = -17.4 + uMid * 34.8;
          const z = 8.4 - vMid * 28.8;
          return Math.hypot(x / 6.2, (z + 6.0) / 5.2) < 1.0; // Open central oculus beneath glass dome!
        },
      }
    );

    // Raised Elliptical Warm-Amber Glass Oculus Lantern Dome over the Rooftop Lounge Void
    addParametricPatch(
      poolGlass,
      36,
      24,
      (u, v) => {
        const a = u * TAU;
        const r = v;
        const x = 6.6 * r * Math.cos(a);
        const z = -6.0 + 5.6 * r * Math.sin(a);
        const y = 15.65 + 1.15 * (1.0 - r * r);
        return [x, y, z];
      },
      colAmber,
      { groundY: 15.2, flip: true, uvScaleU: 12, uvScaleV: 4 }
    );

    // Sculptural Brushed-Bronze Oculus Compression Ring & Full 2-Way Diagrid Space-Frame Ribs!
    const mbBz = poolBronze.get(22000);
    mbBz.addRing(0.0, 15.55, -6.0, 6.0, 6.45, 0.22, 36, colBronze, { groundY: 15.2 });
    mbBz.addRing(0.0, 15.95, -6.0, 3.4, 3.75, 0.16, 32, colBronze, { groundY: 15.5 });
    for (let b = 0; b < 11; b++) {
      const rx = -16.0 + (b / 10) * 32.0;
      const pts = [];
      for (let s = 0; s <= 18; s++) {
        const v = s / 18;
        const z = 8.0 - v * 28.0;
        const u = (rx + 17.4) / 34.8;
        const y = 13.30 + 1.45 * Math.sin(u * Math.PI) + 0.95 * Math.sin(v * Math.PI);
        pts.push([rx, y, z]);
      }
      mbBz.addTube(pts, 0.085, 8, colBronze, { groundY: 13.2 });
    }
    for (let c = 0; c < 10; c++) {
      const rz = -19.2 + (c / 9) * 26.4;
      const pts = [];
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const x = -16.6 + u * 33.2;
        const v = (8.4 - rz) / 28.8;
        const y = 13.22 + 1.45 * Math.sin(u * Math.PI) + 0.95 * Math.sin(clamp(v, 0, 1) * Math.PI);
        pts.push([x, y, rz]);
      }
      mbBz.addTube(pts, 0.068, 8, colSteelDark, { groundY: 13.2 });
    }

    nodeMap.set("architectural_canopy", scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade (L1 Concierge & Lounge, L2 Co-Working Pods, L3 Rooftop Cocktail Bar, Cabanas & Gardens!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const poolTrav = createPrimPool(grp, matTravertine, "cedros_concierge_bar_stone");
    const poolWood = createPrimPool(grp, matParotaLeather, "cedros_sofas_daybeds_tables");
    const poolBronze = createPrimPool(grp, matBrushedBronze, "cedros_barstools_shelving");
    const poolFlora = createPrimPool(grp, matBotanical, "cedros_indoor_gardens");

    const mbTr = poolTrav.get(16000);
    const mbWd = poolWood.get(20000);
    const mbBz = poolBronze.get(20000);
    const mbFl = poolFlora.get(28000);

    // --- Level 1 Ground Lobby: Curved Fluted-Travertine Concierge Desk (West X = -6.2, Z = 3.6 — central axis 100% clear!) ---
    mbTr.addCylinder(-6.2, 0.16, 3.6, 1.85, 1.85, 1.06, 24, colTravertineGold, {
      flutes: 16,
      fluteDepth: 0.06,
      rings: 2,
      groundY: 0.16,
    });
    mbWd.addRing(-6.2, 1.22, 3.6, 1.15, 1.98, 0.08, 24, colParota, { groundY: 1.1 });

    // Sculptural Fluted-Parota & Ceramics Art Feature Wall along L1 East & West Wings (X = ±16.6, Z = -14..+4)
    for (const side of [-1, 1]) {
      for (let wz = -15.0; wz <= 4.0; wz += 0.55) {
        mbWd.addCylinder(side * 16.72, 0.16, wz, 0.08, 0.08, 4.35, 8, colParota, {
          groundY: 0.16,
          capTop: false,
          capBottom: false,
        });
      }
      // 4 Sculpted Travertine Art Plinths with Lathe-Turned Bronze/Ceramic Sculptures per wing
      for (let n = 0; n < 4; n++) {
        const az = -13.5 + n * 5.2;
        const ax = side * 15.6;
        mbTr.addCylinder(ax, 0.16, az, 0.36, 0.32, 0.96, 16, colTravertine, { groundY: 0.16 });
        mbBz.addLathe(
          ax,
          1.12,
          az,
          [[0.12, 0], [0.24, 0.20], [0.14, 0.44], [0.22, 0.64], [0.08, 0.84], [0.0, 0.90]],
          18,
          n % 2 === 0 ? colBronze : colTerracotta,
          { groundY: 1.1 }
        );
      }
    }

    // Central Atrium Sculptural Basalt & Multi-Stem Olive/Ficus Island at (0.0, 0.16, -6.0) (360-deg walk-around centerpiece!)
    mbTr.addRing(0.0, 0.16, -6.0, 1.45, 2.35, 0.48, 28, colTravertine, { groundY: 0.16 });
    mbWd.addRing(0.0, 0.64, -6.0, 1.85, 2.45, 0.07, 28, colParotaLight, { groundY: 0.5 });
    mbFl.addTreeCluster(0.0, 0.35, -6.0, 2, 0.55, 5.4, colParota, colFoliage, {
      seed: 1610,
      trunkSegs: 9,
      canopyLatSegs: 10,
      canopyLonSegs: 12,
      groundY: 0.3,
    });

    // 4 Corner Indoor Atrium Botanical Planters on Level 1 (X = ±7.8, Z = -1.6 & -14.2)
    for (let ci = 0; ci < 4; ci++) {
      const [tx, tz] = [[-7.8, -1.6], [7.8, -1.6], [-7.8, -14.2], [7.8, -14.2]][ci];
      mbTr.addLathe(tx, 0.16, tz, [[0.48, 0], [0.62, 0.46], [0.68, 0.56], [0.54, 0.56], [0.50, 0.35]], 18, colBasalt, { groundY: 0.16 });
      mbFl.addTreeCluster(tx, 0.50, tz, 1, 0.0, 3.8, colParota, ci % 2 === 0 ? colJade : colFoliage, {
        seed: 1630 + ci * 23,
        trunkSegs: 8,
        canopyLatSegs: 9,
        canopyLonSegs: 11,
        groundY: 0.5,
      });
    }

    // Luxury Cognac-Leather & Parota Conversation Sofa Lounges
    const addLuxuryLoungePod = (cx, y0, cz) => {
      mbWd.addBox(cx, y0 + 0.24, cz - 1.35, 3.20, 0.44, 0.92, colCognacLeather, { groundY: y0 });
      mbWd.addBox(cx, y0 + 0.62, cz - 1.72, 3.20, 0.42, 0.20, colCognacLeather, { groundY: y0 + 0.3 });
      mbTr.addCylinder(cx, y0 + 0.02, cz, 0.78, 0.72, 0.36, 18, colTravertine, { groundY: y0 });
      mbBz.addLathe(cx, y0 + 0.38, cz, [[0.10, 0], [0.16, 0.12], [0.08, 0.28], [0.0, 0.30]], 14, colBronze, { groundY: y0 + 0.35 });
      for (const sx of [-1.25, 1.25]) {
        mbWd.addCylinder(cx + sx, y0, cz + 0.65, 0.44, 0.40, 0.44, 16, colTerracotta, { groundY: y0 });
        mbWd.addRing(cx + sx, y0 + 0.44, cz + 0.65, 0.34, 0.46, 0.34, 16, colCognacLeather, { groundY: y0 + 0.4 });
      }
    };
    addLuxuryLoungePod(6.2, 0.16, 3.6);
    addLuxuryLoungePod(-12.8, 0.16, -2.5);
    addLuxuryLoungePod(12.8, 0.16, -2.5);
    addLuxuryLoungePod(-12.8, 0.16, -11.5);
    addLuxuryLoungePod(12.8, 0.16, -11.5);

    // --- Level 2 Sky-Lobby Co-Working & Executive Library Mezzanine (Y = 4.83 m) ---
    for (const side of [-1, 1]) {
      const lx = side * 13.2;
      mbWd.addBox(lx, 4.83 + 0.74, -5.5, 1.35, 0.08, 7.60, colParota, { groundY: 4.83 });
      for (const tz of [-8.6, -5.5, -2.4]) {
        mbBz.addBox(lx, 4.83 + 0.36, tz, 0.90, 0.70, 0.10, colSteelDark, { groundY: 4.83 });
      }
      for (let s = 0; s < 5; s++) {
        const sz = -8.6 + s * 1.55;
        for (const ox of [-0.95, 0.95]) {
          mbBz.addCylinder(lx + ox, 4.83, sz, 0.035, 0.035, 0.56, 8, colBronze, { groundY: 4.83 });
          mbWd.addCylinder(lx + ox, 4.83 + 0.56, sz, 0.20, 0.18, 0.06, 14, colCognacLeather, { groundY: 5.2 });
        }
      }
    }
    // Level 2 South Terrace Bistro Cocktail Tables overlooking Entrance Plaza
    for (const bx of [-11.5, -6.5, -2.2, 2.2, 6.5, 11.5]) {
      const dy = 4.83;
      mbBz.addCylinder(bx, dy, 4.5, 0.22, 0.05, 0.76, 12, colBronze, { groundY: dy });
      mbTr.addCylinder(bx, dy + 0.76, 4.5, 0.52, 0.52, 0.05, 16, colTravertine, { groundY: dy + 0.7 });
      for (const cxOff of [-0.75, 0.75]) {
        mbWd.addCylinder(bx + cxOff, dy, 4.5, 0.24, 0.22, 0.44, 12, colCognacLeather, { groundY: dy });
        mbWd.addRing(bx + cxOff, dy + 0.44, 4.5, 0.18, 0.25, 0.28, 12, colParota, { groundY: dy + 0.4 });
      }
    }

    // --- Level 3 Panoramic Rooftop Lounge: 360-Deg Cocktail Bar, Spirits Tower, Cabana Daybeds & Gardens (Y = 9.24 m) ---
    mbTr.addRing(0.0, 9.24, -16.6, 1.65, 2.45, 1.08, 32, colTravertine, { groundY: 9.24 });
    mbWd.addRing(0.0, 10.32, -16.6, 1.55, 2.58, 0.08, 32, colParota, { groundY: 10.2 });
    mbBz.addRing(0.0, 12.15, -16.6, 1.60, 2.30, 0.14, 32, colBronze, { groundY: 12.0 });

    // Central Backlit Spirits & Decanter Column inside Rooftop Bar (36 lathe-turned crystal/amber decanters!)
    for (const sy of [10.1, 10.8, 11.5]) {
      mbBz.addRing(0.0, sy, -16.6, 0.65, 1.15, 0.05, 24, colBronze, { groundY: sy - 0.1 });
      for (let b = 0; b < 12; b++) {
        const a = (TAU * b) / 12;
        mbBz.addLathe(
          0.90 * Math.cos(a),
          sy + 0.05,
          -16.6 + 0.90 * Math.sin(a),
          [[0.06, 0], [0.08, 0.18], [0.03, 0.28], [0.04, 0.34], [0.0, 0.35]],
          10,
          b % 2 === 0 ? colAmber : colCognacLeather,
          { groundY: sy }
        );
      }
    }
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const sx = 3.05 * Math.cos(a);
      const sz = -16.6 + 3.05 * Math.sin(a);
      if (sz < -19.4) continue;
      mbBz.addCylinder(sx, 9.24, sz, 0.035, 0.035, 0.72, 8, colBronze, { groundY: 9.24 });
      mbWd.addCylinder(sx, 9.96, sz, 0.19, 0.18, 0.06, 14, colCognacLeather, { groundY: 9.8 });
    }

    // 4 Rooftop Panoramic Lounge Cabanas on East & West Level 3 Terraces (X = ±13.2, Z = -2.2 & -10.0)
    for (const side of [-1, 1]) {
      for (const cz of [-2.2, -10.0]) {
        const cx = side * 13.4;
        const ry = 9.24;
        mbWd.addBox(cx, ry + 0.24, cz, 2.20, 0.36, 2.40, colParota, { groundY: ry });
        mbWd.addBox(cx, ry + 0.48, cz, 2.05, 0.14, 2.25, colTravertine, { groundY: ry + 0.3 });
        for (const px of [-1.02, 1.02]) {
          for (const pz of [-1.12, 1.12]) {
            mbBz.addCylinder(cx + px, ry, cz + pz, 0.035, 0.035, 2.25, 7, colBronze, { groundY: ry });
          }
        }
        for (let sl = -4; sl <= 4; sl++) {
          mbWd.addBox(cx, ry + 2.26, cz + sl * 0.26, 2.24, 0.05, 0.08, colParotaLight, { groundY: ry + 2.1 });
        }
      }
    }

    // Twin Rooftop Fire-Pit Conversation Lounges on South Panoramic Terrace (X = ±6.5, Z = +4.8, Y = 9.24 m)
    for (const fx of [-6.5, 6.5]) {
      addLuxuryLoungePod(fx, 9.24, 4.8);
      mbTr.addRing(fx, 9.24, 4.8, 0.42, 0.84, 0.42, 20, colBasalt, { groundY: 9.24 });
    }

    // 8 Rooftop Lush Ciudad Granja Multi-Trunk Botanical Trees around Level 3 Perimeter
    const roofTrees = [
      [-14.6, 5.2], [14.6, 5.2], [-14.6, 1.4], [14.6, 1.4],
      [-14.6, -13.8], [14.6, -13.8], [-9.2, -16.8], [9.2, -16.8],
    ];
    for (let pi = 0; pi < roofTrees.length; pi++) {
      const [px, pz] = roofTrees[pi];
      mbTr.addCylinder(px, 9.24, pz, 0.72, 0.82, 0.58, 16, colBasalt, { groundY: 9.24 });
      mbFl.addTreeCluster(px, 9.65, pz, 2, 0.50, 3.3, colParota, pi % 2 === 0 ? colPrimavera : colJade, {
        seed: 1680 + pi * 31,
        trunkSegs: 8,
        canopyLatSegs: 9,
        canopyLonSegs: 11,
        groundY: 9.6,
      });
    }

    nodeMap.set("interior_furniture_or_facade", scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting (72-Teardrop Double-Helix Atrium Sculpture, Halo Rings, Onyx Bar & Rooftop Fire-Pits!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const poolGlow = createPrimPool(grp, matWarmOled, "cedros_spiral_teardrops_firepits");
    const poolCable = createPrimPool(grp, matBrushedBronze, "cedros_pendant_suspension_cables");

    const mbOl = poolGlow.get(28000);
    const mbCb = poolCable.get(16000);

    // Signature Double-Helix Cascade of 72 Blown-Amber-Glass Teardrop Pendants inside the Oculus Atrium Void!
    for (let strand = 0; strand < 2; strand++) {
      for (let i = 0; i < 36; i++) {
        const t = i / 35;
        const ang = strand * Math.PI + t * 2.6 * TAU;
        const rad = 0.95 + 2.65 * (1.0 - t * 0.42);
        const px = rad * Math.cos(ang);
        const pz = -6.0 + rad * Math.sin(ang);
        const py = 4.2 + t * 10.2;

        mbCb.addCylinder(px, py + 0.42, pz, 0.011, 0.011, 15.3 - py, 5, colBronze, {
          groundY: py,
          capTop: false,
          capBottom: false,
        });
        mbOl.addLathe(
          px,
          py,
          pz,
          [[0.0, 0.0], [0.15, 0.14], [0.18, 0.28], [0.09, 0.42], [0.0, 0.48]],
          16,
          (i + strand) % 3 === 0 ? colFireOrange : colAmber,
          { groundY: py, aoStrength: 0.02 }
        );
      }
    }

    // 4 Brushed-Bronze & Warm OLED Halo Ring Chandeliers over L1 & L2 Lounges
    for (const [hx, hy, hz] of [[-12.8, 3.85, -2.5], [12.8, 3.85, -2.5], [-12.8, 8.25, -5.5], [12.8, 8.25, -5.5]]) {
      mbCb.addRing(hx, hy, hz, 0.92, 1.02, 0.07, 24, colBronze, { groundY: hy - 0.2 });
      mbOl.addRing(hx, hy - 0.03, hz, 0.93, 1.01, 0.04, 24, colAmber, { groundY: hy - 0.2, aoStrength: 0.02 });
    }

    // Backlit Warm Onyx Rooftop Bar Apron + Glowing Amber Fire-Pit Embers on Level 3!
    mbOl.addCylinder(0.0, 9.30, -16.6, 2.47, 2.47, 0.96, 32, colAmber, {
      groundY: 9.24,
      aoStrength: 0.02,
      capTop: false,
      capBottom: false,
    });
    for (const fx of [-6.5, 6.5]) {
      for (let f = 0; f < 6; f++) {
        const a = (TAU * f) / 6;
        mbOl.addLathe(
          fx + 0.18 * Math.cos(a),
          9.64,
          4.8 + 0.18 * Math.sin(a),
          [[0.14, 0], [0.10, 0.18], [0.04, 0.34], [0.0, 0.42]],
          10,
          f % 2 === 0 ? colFireOrange : colAmber,
          { groundY: 9.6, aoStrength: 0.01 }
        );
      }
    }

    // Continuous Warm OLED Cove Strips under Level 2, Level 3, Skybridge & Porte-Cochere Forecourt Lamps
    for (const fy of [4.56, 8.96]) {
      mbOl.addBox(0.0, fy, -13.15, 17.4, 0.05, 0.08, colAmber, { groundY: fy, aoStrength: 0.02 });
      mbOl.addBox(0.0, fy, 1.15, 17.4, 0.05, 0.08, colAmber, { groundY: fy, aoStrength: 0.02 });
      mbOl.addBox(-8.75, fy, -6.0, 0.08, 0.05, 14.3, colAmber, { groundY: fy, aoStrength: 0.02 });
      mbOl.addBox(8.75, fy, -6.0, 0.08, 0.05, 14.3, colAmber, { groundY: fy, aoStrength: 0.02 });
    }

    for (const fx of [-14.6, -8.2, 8.2, 14.6]) {
      mbCb.addCylinder(fx, 0.16, 10.6, 0.09, 0.06, 4.2, 12, colBronze, { groundY: 0.16 });
      mbOl.addSphere(fx, 4.50, 10.6, 0.20, 0.24, 0.20, 10, 12, colAmber, { groundY: 4.3, aoStrength: 0.02 });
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

buildI61();
