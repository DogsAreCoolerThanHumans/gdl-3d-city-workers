#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: L154 — Midtown Jalisco — Lopez Mateos Norte Mixed-Use Complex
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L154";
const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw?.shards) ? raw.shards : [];
  const found = list.find((s) => s && s.id === shardId);
  if (!found) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return found;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function mixRgba(a, b, t) {
  const s = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * s,
    a[1] + (b[1] - a[1]) * s,
    a[2] + (b[2] - a[2]) * s,
    1.0,
  ];
}

function bakeAo(y, ny, groundY = 0.0, aoStr = 0.35, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(fade * dir * extra, 0.25, 1.06);
}

/**
 * Shared-vertex horizontal (+Y or -Y) relief grid (~0.52 verts/tri).
 */
function addHorizontalReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn, opts = {}) {
  const cols = Math.max(1, Math.round(nx));
  const rows = Math.max(1, Math.round(nz));
  const flipDown = Boolean(opts.flipDown);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvScale = opts.uvScale ?? 0.35;

  const stride = cols + 1;
  const ys = new Float64Array((cols + 1) * (rows + 1));
  const colors = new Array((cols + 1) * (rows + 1));
  const aos = new Float64Array((cols + 1) * (rows + 1));

  for (let iz = 0; iz <= rows; iz++) {
    const v = iz / rows;
    const z = z0 + (z1 - z0) * v;
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const x = x0 + (x1 - x0) * u;
      const k = iz * stride + ix;
      const r = evalFn(x, z, u, v, ix, iz);
      ys[k] = r.y;
      colors[k] = r.color;
      aos[k] = r.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  const stepX = (x1 - x0) / cols;
  const stepZ = (z1 - z0) / rows;

  for (let iz = 0; iz <= rows; iz++) {
    const v = iz / rows;
    const z = z0 + (z1 - z0) * v;
    const izPrev = Math.max(0, iz - 1);
    const izNext = Math.min(rows, iz + 1);
    const dz = Math.max(1e-6, (izNext - izPrev) * stepZ);

    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const x = x0 + (x1 - x0) * u;
      const ixPrev = Math.max(0, ix - 1);
      const ixNext = Math.min(cols, ix + 1);
      const dx = Math.max(1e-6, (ixNext - ixPrev) * stepX);

      const k = iz * stride + ix;
      const y = ys[k];
      const dyx = ys[iz * stride + ixNext] - ys[iz * stride + ixPrev];
      const dyz = ys[izNext * stride + ix] - ys[izPrev * stride + ix];

      let [nxv, nyv, nzv] = norm3(-dz * dyx, dz * dx, -dyz * dx);
      if (flipDown) {
        nxv = -nxv;
        nyv = -nyv;
        nzv = -nzv;
      }
      const f = bakeAo(y, nyv, groundY, aoStr, aos[k]);
      mb.addVertex(x, y, z, nxv, nyv, nzv, x * uvScale, z * uvScale, shadeColor(colors[k], f));
    }
  }

  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const d = a + stride;
      const c = d + 1;
      if (flipDown) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(d, c, b, a);
      }
    }
  }
}

/**
 * Shared-vertex vertical architectural relief wall (~0.52 verts/tri).
 */
function addVerticalFacadeRelief(mb, side, fixedCoord, s0, s1, y0, y1, ns, ny, evalFn, opts = {}) {
  const cols = Math.max(1, Math.round(ns));
  const rows = Math.max(1, Math.round(ny));
  const groundY = opts.groundY ?? 0.16;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScale = opts.uvScale ?? 0.40;

  const stride = cols + 1;
  const rel = new Float64Array((cols + 1) * (rows + 1));
  const colors = new Array((cols + 1) * (rows + 1));
  const aos = new Float64Array((cols + 1) * (rows + 1));

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const y = y0 + (y1 - y0) * v;
    for (let is = 0; is <= cols; is++) {
      const u = is / cols;
      const s = s0 + (s1 - s0) * u;
      const k = iy * stride + is;
      const r = evalFn(s, y, u, v, is, iy);
      rel[k] = r.relief;
      colors[k] = r.color;
      aos[k] = r.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  const stepS = (s1 - s0) / cols;
  const stepY = (y1 - y0) / rows;

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const y = y0 + (y1 - y0) * v;
    const iyPrev = Math.max(0, iy - 1);
    const iyNext = Math.min(rows, iy + 1);
    const dy = Math.max(1e-6, (iyNext - iyPrev) * stepY);

    for (let is = 0; is <= cols; is++) {
      const u = is / cols;
      const s = s0 + (s1 - s0) * u;
      const isPrev = Math.max(0, is - 1);
      const isNext = Math.min(cols, is + 1);
      const ds = Math.max(1e-6, (isNext - isPrev) * stepS);

      const k = iy * stride + is;
      const dr = rel[k];
      const drs = (rel[iy * stride + isNext] - rel[iy * stride + isPrev]) / ds;
      const dry = (rel[iyNext * stride + is] - rel[iyPrev * stride + is]) / dy;

      let x = 0, z = 0, nxv = 0, nyv = -dry, nzv = 0;
      if (side === "+Z") {
        x = s;
        z = fixedCoord + dr;
        [nxv, nyv, nzv] = norm3(-drs, -dry, 1.0);
      } else if (side === "-Z") {
        x = s;
        z = fixedCoord - dr;
        [nxv, nyv, nzv] = norm3(drs, -dry, -1.0);
      } else if (side === "+X") {
        x = fixedCoord + dr;
        z = s;
        [nxv, nyv, nzv] = norm3(1.0, -dry, -drs);
      } else {
        x = fixedCoord - dr;
        z = s;
        [nxv, nyv, nzv] = norm3(-1.0, -dry, drs);
      }

      const f = bakeAo(y, nyv, groundY, aoStr, aos[k]);
      mb.addVertex(x, y, z, nxv, nyv, nzv, s * uvScale, y * uvScale, shadeColor(colors[k], f));
    }
  }

  for (let iy = 0; iy < rows; iy++) {
    for (let is = 0; is < cols; is++) {
      const a = start + iy * stride + is;
      const b = a + 1;
      const d = a + stride;
      const c = d + 1;
      if (side === "+Z" || side === "-X") {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(b, a, d, c);
      }
    }
  }
}

function buildMidtownJaliscoL154() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L154_Midtown_Jalisco_Mixed_Use_Complex");

  // Warm Zero-Blue OLED PBR Material Library
  const matTravertine = scene.addMaterial("Travertino_Granito_Midtown", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
  });
  const matTowerMullion = scene.addMaterial("Aluminio_Bronce_Torre_Midtown", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.28,
  });
  const matWarmWood = scene.addMaterial("Nogal_Parota_Atrio_Midtown", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.60,
  });
  const matRoad = scene.addMaterial("Asfalto_Lopez_Mateos_Norte", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCurtainGlass = scene.addMaterial("Cristal_Ambar_Templado_Midtown", {
    baseColorFactor: [0.90, 0.82, 0.70, 0.64],
    metallicFactor: 0.24,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jardineras_Ficus_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matWarmOled = scene.addMaterial("OLED_Soffit_Chandelier_Ambar", {
    baseColorFactor: [1.0, 0.87, 0.55, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.14],
  });

  // Strict Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#282523");
  const colDropOffStone = hexToLinear("#56463D");
  const colLaneWhite = hexToLinear("#F2ECE0");
  const colTravertineLight = hexToLinear("#F1E8DC");
  const colTravertineSand = hexToLinear("#DFCBB0");
  const colSandstone = hexToLinear("#C9A882");
  const colCharcoalBronze = hexToLinear("#2F2823");
  const colChampagne = hexToLinear("#D6B688");
  const colBrass = hexToLinear("#CC9848");
  const colWalnut = hexToLinear("#643D24");
  const colLeatherCognac = hexToLinear("#B66138");
  const colGlassBronze = hexToLinear("#5D4B3B");
  const colOledAmber = hexToLinear("#FFB74D");
  const colOledOrange = hexToLinear("#FF6B00");
  const colTrafficGold = hexToLinear("#F0A830");
  const colTrunk = hexToLinear("#4D3525");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#48825B");
  const colPrimavera = hexToLinear("#E6A12E");

  const partNodeMap = new Map();

  // =========================================================================
  // 1. walkable_floor_slab — Av. Lopez Mateos Drop-Off (Y = 0.000m), 0.160m Forecourt
  //    with ADA Ramps, 18.5m-Deep Walkable Grand Atrium Floor & U-Mezzanine Deck!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbStreet = grp.addPrimitive(matRoad, "lopez_mateos_dropoff_0m");
    const mbPlaza = grp.addPrimitive(matTravertine, "forecourt_and_atrium_slab_016m");

    // Front (+Z) Av. Lopez Mateos Norte drop-off lane & perimeter datum aprons (minY = 0.0000m!)
    addHorizontalReliefGrid(mbStreet, -25.0, 25.0, 12.20, 17.40, 96, 16, (x, z, u, v) => {
      const border = (u === 0 || u === 1 || v === 0 || v === 1);
      const crown = Math.sin(Math.PI * v) * 0.025;
      const isValetBay = Math.abs(x) < 10.5 && z < 14.3;
      const cobble = isValetBay ? Math.max(0, Math.sin(x * 13.0) * Math.sin(z * 13.0)) * 0.006 : 0.0;
      return {
        y: border ? 0.0 : Math.max(0.0, crown + cobble),
        color: isValetBay ? colDropOffStone : colAsphalt,
        ao: 1.0,
      };
    }, { groundY: 0.0, aoStrength: 0.18 });

    addHorizontalReliefGrid(mbStreet, -25.0, 25.0, -23.5, -21.95, 56, 6, (x, z, u, v) => ({
      y: (v === 0 || v === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.015,
      color: colAsphalt,
      ao: 0.96,
    }), { groundY: 0.0, aoStrength: 0.18 });

    for (const [xA, xB] of [[-25.0, -23.45], [23.45, 25.0]]) {
      addHorizontalReliefGrid(mbStreet, xA, xB, -22.0, 12.25, 6, 48, (x, z, u) => ({
        y: (u === 0 || u === 1) ? 0.0 : Math.sin(Math.PI * u) * 0.014,
        color: colDropOffStone,
        ao: 0.98,
      }), { groundY: 0.0, aoStrength: 0.18 });
    }

    // Zebra crosswalk on Lopez Mateos approach
    for (const cxw of [-14.0, 14.0]) {
      for (let k = 0; k < 6; k++) {
        mbPlaza.addBox(cxw, 0.026, 12.7 + k * 0.68, 2.30, 0.012, 0.36, colLaneWhite, { skipBottom: true, groundY: 0.0 });
      }
    }

    // Continuous 0.160m Raised Landscaped Forecourt Plaza + 18.5m-Deep Walkable Grand Atrium Floor Slab
    // Spans X in [-23.5, 23.5], Z in [-22.0, 12.25], with beveled 0.16m curbs & dual ADA ramps at (+-9.2, 11.65)!
    addHorizontalReliefGrid(mbPlaza, -23.5, 23.5, -22.0, 12.25, 88, 68, (x, z) => {
      const curbDist = Math.min(23.5 - Math.abs(x), 12.25 - z, z - (-22.0));
      let y = curbDist <= 0 ? 0.0 : (curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160);

      for (const rx of [-9.2, 9.2]) {
        const d = Math.hypot((x - rx) * 0.85, (z - 11.65) * 0.90);
        if (d < 1.45) {
          y = Math.min(y, 0.160 * clamp((d - 0.32) / 1.13, 0.04, 1.0));
        }
      }

      // Inside Grand Double-Height Lobby Atrium: X in [-11.5, 11.5], Z in [-10.5, 8.0]
      const inAtrium = Math.abs(x) < 11.5 && z > -10.5 && z <= 8.0;
      if (inAtrium) {
        const tx = Math.abs(((x % 0.95) + 0.95) % 0.95 - 0.475);
        const tz = Math.abs(((z % 0.95) + 0.95) % 0.95 - 0.475);
        const groove = (tx > 0.44 || tz > 0.44) ? -0.003 : 0.0;
        const isCarpetRunner = Math.abs(x) < 1.95;
        const checker = ((Math.floor(x / 0.95) + Math.floor(z / 0.95)) & 1) === 0;
        return {
          y: y + 0.002 + groove,
          color: isCarpetRunner ? colTravertineLight : (checker ? colTravertineSand : colChampagne),
          ao: 0.96,
        };
      }
      return {
        y,
        color: curbDist < 0.24 ? colTravertineLight : colTravertineSand,
        ao: 0.98,
      };
    }, { groundY: 0.0 });

    // Level-2 U-Shaped Mezzanine Gallery Floor Slab at Y = 4.65m inside the Double-Height Atrium
    // Left gallery [-11.4..-6.8], Right gallery [6.8..11.4], Rear crossover [-11.4..11.4, Z=-10.4..-6.8]
    mbPlaza.addBox(-9.1, 4.52, -0.8, 4.6, 0.26, 17.2, colTravertineLight, { groundY: 4.3 });
    mbPlaza.addBox(9.1, 4.52, -0.8, 4.6, 0.26, 17.2, colTravertineLight, { groundY: 4.3 });
    mbPlaza.addBox(0.0, 4.52, -8.6, 13.8, 0.26, 3.6, colTravertineLight, { groundY: 4.3 });

    // Stepped Exterior Level-3 Mercado Gourmet Dining Terrace Deck on +Z Podium Setback (Y = 9.40m, Z = 5.5..8.0)
    mbPlaza.addBox(-13.0, 9.35, 6.75, 19.0, 0.24, 2.50, colTravertineSand, { groundY: 9.0 });
    mbPlaza.addBox(13.0, 9.35, 6.75, 19.0, 0.24, 2.50, colTravertineSand, { groundY: 9.0 });

    partNodeMap.set("walkable_floor_slab", scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Exact (localX: 0.0, localZ: +8.0, widthM: 2.8, heightM: 3.4, hollowDepthM: 6.0)
  //    Double-Height Bronze & Travertine Atrium Portal — 100% OPEN X in [-1.90, +1.90], Y in [0.16, 4.42]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbBronze = grp.addPrimitive(matTowerMullion, "midtown_portal_bronze_frame");
    const mbStone = grp.addPrimitive(matTravertine, "midtown_portal_travertine_piers");
    const mbGlass = grp.addPrimitive(matCurtainGlass, "midtown_portal_open_doors");

    const ex = 0.0;
    const ez = 8.0;

    // Flush threshold plate at Y = 0.163m
    mbStone.addBox(ex, 0.163, ez, 3.90, 0.008, 0.88, colTravertineLight, { skipBottom: true, groundY: 0.16 });
    mbBronze.addBox(ex, 0.168, ez + 0.22, 3.45, 0.006, 0.09, colBrass, { skipBottom: true, groundY: 0.16 });

    // Flanking Monumental Fluted Travertine & Dark-Bronze Portal Columns at X = +-2.30m
    // Leaves 3.70m clear width (>> 2.80m!) and 4.28m clear height (>> 3.40m!)
    for (const sx of [-1, 1]) {
      const px = sx * 2.30;
      mbStone.addBox(px, 2.35, ez + 0.05, 0.72, 4.38, 1.05, colTravertineLight, { groundY: 0.16 });
      for (let f = -2; f <= 2; f++) {
        mbBronze.addBox(px - sx * 0.22, 2.35, ez + f * 0.18, 0.36, 4.34, 0.06, colCharcoalBronze, { groundY: 0.16 });
      }

      // Twin frameless glass vestibule doors swung 90 degrees OPEN inward at X = +-1.86 (Z = 7.9 -> 6.5)
      const dx = sx * 1.86;
      mbGlass.addBox(dx, 1.92, ez - 0.68, 0.036, 3.42, 1.28, colGlassBronze, { groundY: 0.16 });
      mbBronze.addBox(dx, 0.24, ez - 0.68, 0.056, 0.14, 1.30, colBrass, { groundY: 0.16 });
      mbBronze.addBox(dx, 3.58, ez - 0.68, 0.056, 0.12, 1.30, colBrass, { groundY: 3.4 });
      mbBronze.addTube([[dx - sx * 0.04, 1.15, ez - 1.18], [dx - sx * 0.04, 2.28, ez - 1.18]], 0.018, 8, colBrass, {
        groundY: 1.0,
      });
    }

    // Upper Transom Spandrel Beam & Glazed Clerestory strictly ABOVE Y = 4.46m (up to Y = 8.80m!)
    mbBronze.addBox(ex, 4.66, ez + 0.05, 5.32, 0.40, 1.08, colCharcoalBronze, { groundY: 4.4 });
    mbGlass.addBox(ex, 6.75, ez + 0.02, 4.20, 3.75, 0.06, colGlassBronze, { groundY: 4.8 });
    for (const mx of [-1.05, 0.0, 1.05]) {
      mbBronze.addBox(mx, 6.75, ez + 0.04, 0.10, 3.80, 0.18, colChampagne, { groundY: 4.8 });
    }
    mbStone.addBox(ex, 8.85, ez + 0.10, 5.40, 0.44, 1.12, colTravertineLight, { groundY: 8.6 });

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. primary_structure — Stepped Mixed-Use Retail Podium (Z = +8.0 Front) +
  //    Double-Height Hollow Atrium Shell + 38.4m Stepped High-Rise Corporate/Hotel Tower!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbPodium = grp.addPrimitive(matTravertine, "midtown_stepped_podium_facades");
    const mbTower = grp.addPrimitive(matTowerMullion, "midtown_highrise_tower");
    const mbAtriumWalls = grp.addPrimitive(matWarmWood, "midtown_double_height_atrium_shell");

    const makePodiumEval = (baseCol, finCol, bayW = 2.80) => (s, y) => {
      const bFrac = (((s % bayW) + bayW) % bayW) / bayW;
      const fFrac = ((y - 0.16) % 4.65) / 4.65;
      const isPier = bFrac < 0.15 || bFrac > 0.85;
      const isSlab = fFrac < 0.14 || fFrac > 0.88;
      if (isSlab) return { relief: 0.14, color: baseCol, ao: 1.02 };
      if (isPier) {
        const rib = Math.sin(bFrac * Math.PI * 12.0) * 0.025;
        return { relief: 0.10 + rib, color: finCol, ao: 0.99 };
      }
      const diagBrace = Math.abs(bFrac - fFrac) < 0.045 || Math.abs((1.0 - bFrac) - fFrac) < 0.045;
      if (diagBrace) return { relief: -0.04, color: colCharcoalBronze, ao: 0.88 };
      return { relief: -0.18, color: mixRgba(colGlassBronze, colOledAmber, 0.36), ao: 0.95 };
    };

    // ----- A) +Z PODIUM FACADE AT EXACT Z = +8.00m (100% OPEN AT [-2.30, +2.30]!) -----
    // Lower Podium Tier (Y = 0.16..9.35m) left & right of entrance_main
    addVerticalFacadeRelief(mbPodium, "+Z", 8.0, -23.5, -2.55, 0.16, 9.35, 64, 28, makePodiumEval(colTravertineLight, colSandstone, 2.65), { groundY: 0.16 });
    addVerticalFacadeRelief(mbPodium, "+Z", 8.0, 2.55, 23.5, 0.16, 9.35, 64, 28, makePodiumEval(colTravertineLight, colSandstone, 2.65), { groundY: 0.16 });

    // Set-Back Level-3 Mercado Gourmet Podium Crown (Z = +5.50m, X in [-23.5, +23.5], Y = 9.35..15.20m)
    addVerticalFacadeRelief(mbPodium, "+Z", 5.50, -23.5, 23.5, 9.35, 15.20, 96, 20, makePodiumEval(colTravertineSand, colChampagne, 2.45), { groundY: 9.0 });

    // Outer West (-X = -23.5), East (+X = +23.5) & North Rear (-Z = -22.0) Podium Facades (Y = 0.16..15.20m)
    addVerticalFacadeRelief(mbPodium, "-X", -23.5, -22.0, 8.0, 0.16, 15.20, 72, 38, makePodiumEval(colTravertineSand, colSandstone, 2.75), { groundY: 0.16 });
    addVerticalFacadeRelief(mbPodium, "+X", 23.5, -22.0, 8.0, 0.16, 15.20, 72, 38, makePodiumEval(colTravertineSand, colSandstone, 2.75), { groundY: 0.16 });
    addVerticalFacadeRelief(mbPodium, "-Z", -22.0, -23.5, 23.5, 0.16, 15.20, 92, 38, makePodiumEval(colTravertineSand, colSandstone, 2.85), { groundY: 0.16 });

    // Podium Azotea Deck & Parapets at Y = 15.20m
    addHorizontalReliefGrid(mbPodium, -23.2, 23.2, -21.7, 5.3, 36, 24, (x, z, u, v) => ({
      y: 15.20 + 0.05 * (Math.abs(u - 0.5) + Math.abs(v - 0.5)),
      color: colTravertineLight,
      ao: 1.0,
    }), { groundY: 15.2 });

    // ----- B) DOUBLE-HEIGHT WALKABLE GRAND ATRIUM INTERIOR SHELL (X in [-11.5, 11.5], Z in [-10.5, 8.0], Y = 0.16..9.10m) -----
    addVerticalFacadeRelief(mbAtriumWalls, "+Z", -10.48, -11.5, 11.5, 0.16, 9.10, 56, 24, (x, y) => {
      const slat = Math.sin(x * 22.0) * 0.025;
      const isCoreStone = Math.abs(x) < 4.4;
      return {
        relief: isCoreStone ? 0.05 : 0.02 + Math.max(0, slat),
        color: isCoreStone ? colTravertineLight : (slat > 0 ? colWalnut : colTravertineSand),
        ao: 0.92,
      };
    }, { groundY: 0.16 });

    addVerticalFacadeRelief(mbAtriumWalls, "+X", -11.48, -10.5, 7.95, 0.16, 9.10, 44, 24, (z, y) => {
      const bay = (((z % 3.1) + 3.1) % 3.1) / 3.1;
      const isShopWindow = bay > 0.16 && bay < 0.84 && ((y > 0.4 && y < 3.9) || (y > 4.9 && y < 8.3));
      return {
        relief: isShopWindow ? -0.14 : 0.03,
        color: isShopWindow ? mixRgba(colGlassBronze, colOledAmber, 0.48) : colTravertineLight,
        ao: 0.93,
      };
    }, { groundY: 0.16 });

    addVerticalFacadeRelief(mbAtriumWalls, "-X", 11.48, -10.5, 7.95, 0.16, 9.10, 44, 24, (z, y) => {
      const bay = (((z % 3.1) + 3.1) % 3.1) / 3.1;
      const isShopWindow = bay > 0.16 && bay < 0.84 && ((y > 0.4 && y < 3.9) || (y > 4.9 && y < 8.3));
      return {
        relief: isShopWindow ? -0.14 : 0.03,
        color: isShopWindow ? mixRgba(colGlassBronze, colOledAmber, 0.48) : colTravertineLight,
        ao: 0.93,
      };
    }, { groundY: 0.16 });

    // Coffered Double-Height Atrium Ceiling at Y = 9.10m (facing -Y)
    addHorizontalReliefGrid(mbAtriumWalls, -11.5, 11.5, -10.5, 8.0, 24, 20, (x, z) => {
      const cx = Math.abs(((x % 2.3) + 2.3) % 2.3 - 1.15);
      const cz = Math.abs(((z % 2.3) + 2.3) % 2.3 - 1.15);
      const beam = cx > 0.98 || cz > 0.98;
      return { y: beam ? 8.92 : 9.12, color: beam ? colWalnut : colTravertineLight, ao: 0.92 };
    }, { flipDown: true, groundY: 8.8 });

    // ----- C) STEPPED HIGH-RISE MIDTOWN CORPORATE & HOTEL TOWER (Y = 15.20 .. 38.40m) -----
    const makeTowerCurtainEval = (bayPitch = 1.65, floorPitch = 3.30) => (s, y) => {
      const bFrac = (((s % bayPitch) + bayPitch) % bayPitch) / bayPitch;
      const fFrac = ((y - 15.20) % floorPitch) / floorPitch;
      const isMullion = bFrac < 0.12 || bFrac > 0.88;
      const isSpandrel = fFrac < 0.16 || fFrac > 0.88;
      if (isSpandrel) return { relief: 0.09, color: colChampagne, ao: 1.0 };
      if (isMullion) return { relief: 0.07, color: colCharcoalBronze, ao: 0.98 };
      const warmOffice = Math.sin(s * 0.9 + y * 0.85) > 0.25;
      return {
        relief: -0.10,
        color: mixRgba(colGlassBronze, colOledAmber, warmOffice ? 0.56 : 0.20),
        ao: 0.96,
      };
    };

    // Lower Tower Shaft: X in [-16.5, +4.5], Z in [-20.5, -8.5], Y = 15.20..28.40m
    addVerticalFacadeRelief(mbTower, "+Z", -8.5, -16.5, 4.5, 15.2, 28.4, 54, 34, makeTowerCurtainEval(), { groundY: 15.2 });
    addVerticalFacadeRelief(mbTower, "-Z", -20.5, -16.5, 4.5, 15.2, 28.4, 54, 34, makeTowerCurtainEval(), { groundY: 15.2 });
    addVerticalFacadeRelief(mbTower, "-X", -16.5, -20.5, -8.5, 15.2, 28.4, 34, 34, makeTowerCurtainEval(), { groundY: 15.2 });
    addVerticalFacadeRelief(mbTower, "+X", 4.5, -20.5, -8.5, 15.2, 28.4, 34, 34, makeTowerCurtainEval(), { groundY: 15.2 });
    mbPodium.addBox(-6.0, 28.46, -14.5, 21.2, 0.16, 12.2, colTravertineLight, { groundY: 28.3 });

    // Upper Stepped Crown Tower Shaft: X in [-14.5, +1.5], Z in [-19.8, -9.8], Y = 28.40..38.20m
    addVerticalFacadeRelief(mbTower, "+Z", -9.8, -14.5, 1.5, 28.4, 38.2, 44, 26, makeTowerCurtainEval(), { groundY: 28.4 });
    addVerticalFacadeRelief(mbTower, "-Z", -19.8, -14.5, 1.5, 28.4, 38.2, 44, 26, makeTowerCurtainEval(), { groundY: 28.4 });
    addVerticalFacadeRelief(mbTower, "-X", -14.5, -19.8, -9.8, 28.4, 38.2, 28, 26, makeTowerCurtainEval(), { groundY: 28.4 });
    addVerticalFacadeRelief(mbTower, "+X", 1.5, -19.8, -9.8, 28.4, 38.2, 28, 26, makeTowerCurtainEval(), { groundY: 28.4 });
    mbPodium.addBox(-6.5, 38.30, -14.8, 16.4, 0.24, 10.4, colChampagne, { groundY: 38.0 });

    // Secondary East Boutique Office Pavilion on Podium Roof: X in [8.5, 20.5], Z in [-19.5, -8.5], Y = 15.2..23.8m
    addVerticalFacadeRelief(mbTower, "+Z", -8.5, 8.5, 20.5, 15.2, 23.8, 32, 22, makeTowerCurtainEval(), { groundY: 15.2 });
    addVerticalFacadeRelief(mbTower, "-Z", -19.5, 8.5, 20.5, 15.2, 23.8, 32, 22, makeTowerCurtainEval(), { groundY: 15.2 });
    addVerticalFacadeRelief(mbTower, "-X", 8.5, -19.5, -8.5, 15.2, 23.8, 28, 22, makeTowerCurtainEval(), { groundY: 15.2 });
    addVerticalFacadeRelief(mbTower, "+X", 20.5, -19.5, -8.5, 15.2, 23.8, 28, 22, makeTowerCurtainEval(), { groundY: 15.2 });
    mbPodium.addBox(14.5, 23.90, -14.0, 12.3, 0.22, 11.3, colTravertineLight, { groundY: 23.7 });

    partNodeMap.set("primary_structure", scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Dramatic Cantilevered Steel-and-Glass Lopez Mateos
  //    Arrival Canopy (Z = 8.0 -> 12.2m, Y = 4.55..5.10m) & Podium Sawtooth Skylight!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbSteel = grp.addPrimitive(matTowerMullion, "cantilevered_canopy_girders");
    const mbTimberSoffit = grp.addPrimitive(matWarmWood, "canopy_parota_soffit_louvers");
    const mbCanopyGlass = grp.addPrimitive(matCurtainGlass, "canopy_and_atrium_skylight_glass");

    // Grand 24m-Wide Cantilevered Arrival Canopy over Forecourt (X in [-12.0, +12.0], Z = 8.02 -> 12.20, Y = 4.65m)
    mbSteel.addBox(0.0, 4.78, 10.10, 24.2, 0.22, 4.18, colCharcoalBronze, { groundY: 4.5 });
    mbSteel.addBox(0.0, 4.82, 12.20, 24.5, 0.30, 0.16, colChampagne, { groundY: 4.5 });
    mbCanopyGlass.addBox(0.0, 4.93, 10.10, 23.6, 0.05, 3.92, colGlassBronze, { groundY: 4.7 });

    // Warm Parota wood acoustic louver slats under arrival canopy (bottom at Y = 4.58m >> 3.40m portal!)
    for (let i = 0; i < 32; i++) {
      const lx = -11.6 + (23.2 * i) / 31;
      mbTimberSoffit.addBox(lx, 4.61, 10.10, 0.16, 0.10, 3.88, colWalnut, { groundY: 4.5 });
    }

    // 4 Sculptural V-Shaped Raking Bronze Columns OUTSIDE the [-6.5, +6.5] entrance plaza + 6 Upper Tie-Rods
    for (const vx of [-9.8, -5.8, 5.8, 9.8]) {
      mbSteel.addTube([[vx - 0.55, 0.16, 11.45], [vx, 4.68, 11.60], [vx + 0.55, 0.16, 11.45]], 0.075, 10, colCharcoalBronze, {
        groundY: 0.16,
      });
    }
    for (const tx of [-10.5, -6.5, -2.6, 2.6, 6.5, 10.5]) {
      mbSteel.addTube([[tx, 4.86, 11.95], [tx, 8.60, 8.08]], 0.030, 8, colBrass, { groundY: 4.8 });
    }

    // Level-3 Mercado Gourmet Terrace Shade Pergola (Y = 12.6m, Z = 5.5..7.9) + Roof Sawtooth Atrium Skylight (Y = 15.2..16.6m)
    for (const sx of [-1, 1]) {
      const px = sx * 13.0;
      mbSteel.addBox(px, 12.65, 6.75, 17.8, 0.12, 2.30, colCharcoalBronze, { groundY: 12.5 });
      for (let r = 0; r < 14; r++) {
        mbTimberSoffit.addBox(px - 8.2 + r * 1.26, 12.56, 6.75, 0.18, 0.08, 2.15, colWalnut, { groundY: 12.4 });
      }
      for (const cxCol of [px - 7.5, px, px + 7.5]) {
        mbSteel.addCylinder(cxCol, 9.45, 7.65, 0.09, 0.09, 3.18, 10, colCharcoalBronze, { groundY: 9.4 });
      }
    }

    for (let bay = 0; bay < 3; bay++) {
      const sz = -6.0 + bay * 3.6;
      mbCanopyGlass.addGabledRoof(0.0, 15.22, sz, 11.2, 1.15, 3.4, colGlassBronze, {
        ridgeAlong: "x",
        overhang: 0.15,
        groundY: 15.2,
      });
    }

    partNodeMap.set("architectural_canopy", scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Furnished 18.5m-Deep Double-Height Grand Lobby
  //    (Concierge Island, Gourmet Kiosk, Escalators, Mezzanine Rails, Lounge & Trees!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbWoodFurn = grp.addPrimitive(matWarmWood, "concierge_kiosk_sofas");
    const mbStoneFurn = grp.addPrimitive(matTravertine, "planters_tables_steps");
    const mbMetalFurn = grp.addPrimitive(matTowerMullion, "escalators_elevators_rails");
    const mbGlassFurn = grp.addPrimitive(matCurtainGlass, "mezzanine_and_terrace_rails");
    const mbPlants = grp.addPrimitive(matBotanical, "forecourt_and_atrium_trees");

    // Mezzanine Glass Balustrades (Y = 4.65 -> 5.75m) & Level-3 Terrace Glass Guardrails (Y = 9.45 -> 10.55m)
    mbGlassFurn.addBox(-6.82, 5.20, -0.8, 0.04, 1.10, 16.8, colGlassBronze, { groundY: 4.6 });
    mbGlassFurn.addBox(6.82, 5.20, -0.8, 0.04, 1.10, 16.8, colGlassBronze, { groundY: 4.6 });
    mbGlassFurn.addBox(0.0, 5.20, -6.82, 13.6, 1.10, 0.04, colGlassBronze, { groundY: 4.6 });
    mbMetalFurn.addTube([[-6.82, 5.76, 7.6], [-6.82, 5.76, -6.82], [6.82, 5.76, -6.82], [6.82, 5.76, 7.6]], 0.032, 7, colBrass, {
      groundY: 5.5,
    });

    for (const sx of [-1, 1]) {
      mbGlassFurn.addBox(sx * 13.0, 10.02, 7.92, 18.6, 1.10, 0.04, colGlassBronze, { groundY: 9.4 });
      mbMetalFurn.addTube([[sx * 13.0 - 9.3, 10.58, 7.92], [sx * 13.0 + 9.3, 10.58, 7.92]], 0.032, 7, colBrass, {
        groundY: 10.0,
      });
    }

    // Twin Sculpted Escalators ascending from Ground Atrium (Z = -1.8) to Level-2 Mezzanine (Z = -6.8) at X = +-4.6m
    // Center [-2.4, +2.4] walkthrough corridor remains 100% clear all 18.5m back to Z = -10.4!
    for (const sx of [-1, 1]) {
      const ex = sx * 4.65;
      const nSteps = 18;
      for (let s = 0; s < nSteps; s++) {
        const t = s / nSteps;
        const sy = 0.16 + 4.49 * ((s + 1) / nSteps);
        const sz = -1.8 - 5.0 * t;
        mbMetalFurn.addBox(ex, sy - 0.06, sz, 1.18, 0.12, 0.30, colCharcoalBronze, { groundY: 0.16 });
      }
      // Inclined stainless truss & glass balustrades + moving black handrail loop
      for (const sideOff of [-0.64, 0.64]) {
        mbGlassFurn.addFlatQuad(
          [ex + sideOff, 0.20, -1.6],
          [ex + sideOff, 4.65, -6.8],
          [ex + sideOff, 5.58, -6.8],
          [ex + sideOff, 1.12, -1.6],
          colGlassBronze,
          { groundY: 0.16 }
        );
        mbMetalFurn.addTube([
          [ex + sideOff, 1.08, -1.4],
          [ex + sideOff, 1.14, -1.6],
          [ex + sideOff, 5.60, -6.8],
          [ex + sideOff, 5.54, -7.1],
        ], 0.035, 7, colCharcoalBronze, { groundY: 1.0 });
      }
    }

    // West VIP Concierge Oval Desk (X = -4.8, Z = +3.2) & East Gourmet Gelateria/Espresso Island (X = +4.8, Z = +3.2)
    mbWoodFurn.addLathe(-4.8, 0.16, 3.2, [
      [1.15, 0.0], [1.15, 0.14], [1.08, 0.18], [1.08, 0.98], [1.20, 1.04], [1.20, 1.10], [0.74, 1.10], [0.74, 0.18],
    ], 22, colWalnut, { groundY: 0.16 });
    mbStoneFurn.addRing(-4.8, 1.24, 3.2, 0.72, 1.22, 0.06, 22, colTravertineLight, { groundY: 1.2 });

    mbWoodFurn.addBox(4.8, 0.66, 3.2, 1.85, 1.00, 2.75, colWalnut, { groundY: 0.16 });
    mbStoneFurn.addBox(4.8, 1.19, 3.2, 1.98, 0.06, 2.88, colTravertineLight, { groundY: 1.1 });
    mbGlassFurn.addBox(4.15, 1.44, 3.2, 0.56, 0.46, 1.95, colGlassBronze, { groundY: 1.2 });
    mbMetalFurn.addBox(5.25, 1.42, 2.4, 0.48, 0.42, 0.78, colChampagne, { groundY: 1.2 });

    // 4 Cognac-Leather Lounge Sofa & Marble Coffee Table Clusters inside Atrium (X = +-8.6, Z = +3.2 & -3.6)
    for (const lx of [-8.6, 8.6]) {
      for (const lz of [3.2, -3.6]) {
        mbWoodFurn.addBox(lx, 0.44, lz, 0.85, 0.42, 2.40, colLeatherCognac, { groundY: 0.16 });
        mbWoodFurn.addBox(lx + (lx > 0 ? 0.34 : -0.34), 0.82, lz, 0.20, 0.56, 2.40, colWalnut, { groundY: 0.16 });
        const tx = lx + (lx > 0 ? -1.05 : 1.05);
        mbMetalFurn.addCylinder(tx, 0.16, lz, 0.18, 0.14, 0.38, 12, colBrass, { groundY: 0.16 });
        mbStoneFurn.addCylinder(tx, 0.54, lz, 0.52, 0.52, 0.05, 16, colTravertineLight, { groundY: 0.5 });
      }
    }

    // 4 Brass High-Speed Elevator Doors on Rear North Atrium Core Wall (Z = -10.42)
    for (const exDoor of [-2.4, -0.8, 0.8, 2.4]) {
      mbMetalFurn.addBox(exDoor, 1.42, -10.42, 1.05, 2.48, 0.06, colBrass, { groundY: 0.16 });
    }

    // 6 Sculpted Forecourt Granite Planters + Lush Primavera & Ficus Trees along Av. Lopez Mateos (Z = 10.6)
    for (let i = 0; i < 6; i++) {
      const px = [-19.5, -14.5, -6.2, 6.2, 14.5, 19.5][i];
      const pz = 10.65;
      mbStoneFurn.addRing(px, 0.16, pz, 0.65, 1.05, 0.48, 16, colTravertineLight, { groundY: 0.16 });
      const isOutsideCanopy = Math.abs(px) > 13.0;
      mbPlants.addTreeCluster(
        px,
        0.44,
        pz,
        1,
        0.0,
        isOutsideCanopy ? 6.8 : 3.6,
        colTrunk,
        i % 2 === 0 ? colPrimavera : colJade,
        {
          seed: 1540 + i * 47,
          trunkSegs: 9,
          canopyLatSegs: 8,
          canopyLonSegs: 10,
          groundY: 0.16,
        }
      );
    }

    // 2 Indoor Atrium Ficus Trees in Lathed Travertine Urns (X = +-3.6, Z = -8.6)
    for (const ix of [-3.5, 3.5]) {
      mbStoneFurn.addLathe(ix, 0.16, -8.6, [[0.34, 0.0], [0.46, 0.28], [0.52, 0.64], [0.44, 0.64]], 14, colTravertineLight, {
        groundY: 0.16,
      });
      mbPlants.addTreeCluster(ix, 0.72, -8.6, 1, 0.0, 3.4, colTrunk, colJadeLight, {
        seed: ix < 0 ? 1591 : 1599,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.16,
      });
    }

    partNodeMap.set("interior_furniture_or_facade", scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — Recessed Canopy OLED Soffit Grid, Mezzanine Light Coves,
  //    Cascading Double-Height Brass/Amber Tube Chandelier (Y >= 5.6m) & Tower Crown!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbOled = grp.addPrimitive(matWarmOled, "midtown_oled_strips_and_tubes");
    const mbHangers = grp.addPrimitive(matTowerMullion, "chandelier_cables_bollards");

    // 9 Linear Warm-Amber OLED Soffit Strips recessed under the Lopez Mateos Arrival Canopy (Y = 4.55m)
    for (let i = -4; i <= 4; i++) {
      mbOled.addBox(i * 2.45, 4.55, 10.10, 0.11, 0.04, 3.60, colOledAmber, { aoStrength: 0.02, groundY: 4.5 });
    }
    mbOled.addBox(0.0, 4.82, 12.29, 18.0, 0.10, 0.03, colOledOrange, { aoStrength: 0.02, groundY: 4.5 });

    // Continuous Mezzanine Slab-Edge Warm OLED Cove Ribbons (Y = 4.42m >> 3.40m portal height!)
    mbOled.addBox(-6.80, 4.42, -0.8, 0.08, 0.08, 17.0, colOledAmber, { aoStrength: 0.02, groundY: 4.4 });
    mbOled.addBox(6.80, 4.42, -0.8, 0.08, 0.08, 17.0, colOledAmber, { aoStrength: 0.02, groundY: 4.4 });
    mbOled.addBox(0.0, 4.42, -6.80, 13.6, 0.08, 0.08, colOledAmber, { aoStrength: 0.02, groundY: 4.4 });

    // Cascading Sculptural Atrium Chandelier (24 vertical glowing amber glass tubes suspended at Y = 5.8..8.8m!)
    for (let k = 0; k < 24; k++) {
      const ang = (TAU * k) / 24;
      const rad = 1.4 + (k % 3) * 0.75;
      const cx = Math.cos(ang) * rad;
      const cz = -1.2 + Math.sin(ang) * rad * 1.4;
      const botY = 5.85 + Math.sin(k * 0.9) * 0.45;
      mbHangers.addCylinder(cx, botY + 0.75, cz, 0.014, 0.014, 9.05 - (botY + 0.75), 5, colBrass, { groundY: 5.8 });
      mbOled.addCylinder(cx, botY, cz, 0.055, 0.055, 0.75, 10, k % 4 === 0 ? colOledOrange : colOledAmber, {
        aoStrength: 0.02,
        groundY: 5.8,
      });
    }

    // Dual ADA Ramp 3D Yellow Tactile Warning Dome Mats + 8 Lighted Forecourt Bollards
    for (const rx of [-9.2, 9.2]) {
      mbOled.addBox(rx, 0.055, 11.88, 1.15, 0.020, 0.54, colTrafficGold, { skipBottom: true, aoStrength: 0.05 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbOled.addCylinder(rx + dx * 0.14, 0.065, 11.88 + dz * 0.15, 0.026, 0.017, 0.014, 6, colOledAmber, {
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    }
    for (const bx of [-21.0, -16.5, -11.5, -3.6, 3.6, 11.5, 16.5, 21.0]) {
      mbHangers.addCylinder(bx, 0.16, 11.80, 0.09, 0.08, 0.84, 12, colCharcoalBronze, { flutes: 6, groundY: 0.16 });
      mbOled.addCylinder(bx, 0.84, 11.80, 0.076, 0.076, 0.14, 12, colOledAmber, { aoStrength: 0.02, groundY: 0.8 });
    }

    // High-Rise Tower Crown Architectural Horizon Light Bands (Y = 28.45m & Y = 38.25m)
    mbOled.addBox(-6.0, 28.48, -8.42, 21.0, 0.12, 0.06, colOledAmber, { aoStrength: 0.02, groundY: 28.4 });
    mbOled.addBox(-6.5, 38.28, -9.72, 16.2, 0.16, 0.06, colOledOrange, { aoStrength: 0.02, groundY: 38.2 });
    mbOled.addBox(-6.5, 38.28, -19.88, 16.2, 0.16, 0.06, colOledOrange, { aoStrength: 0.02, groundY: 38.2 });

    partNodeMap.set("warm_oled_lighting", scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = partNodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: `${entry.id}_Root`,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      tier: entry.tier,
      license: "MIT",
    },
  });

  for (const grp of scene.meshGroups) {
    for (const prim of grp.primitives) {
      if (prim.vertexCount >= 60000) {
        throw new Error(`Primitive ${prim.name} has ${prim.vertexCount} vertices (>= 60000 Uint16 cap)`);
      }
    }
  }

  const stats = scene.writeGlb(OUT_GLB);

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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile}`, JSON.stringify(stats));
}

buildMidtownJaliscoL154();
