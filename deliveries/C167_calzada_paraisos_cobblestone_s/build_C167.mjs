#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C167 — Calzada de los Paraisos Cobblestone Blvd South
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
const SHARD_ID = "C167";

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

function bakeAo(y, ny, groundY = 0.0, aoStr = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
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
  const aoStr = opts.aoStrength ?? 0.32;
  const uvScale = opts.uvScale ?? 0.36;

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
  const uvScale = opts.uvScale ?? 0.42;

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

function buildCalzadaParaisosC167() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C167_Calzada_Paraisos_Cobblestone_South");

  // Warm Zero-Blue OLED PBR Materials
  const matCobbleRoad = scene.addMaterial("Empedrado_Huellas_Paraisos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matBanqueta = scene.addMaterial("Banqueta_Concreto_016m_Paraisos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Cantera_Concreto_Aparente_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matBrickTeja = scene.addMaterial("Ladrillo_Teja_Quinta_CiudadGranja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
  });
  const matBronze = scene.addMaterial("Bronce_Herreria_Parota_Metal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Templado_Calido_Paraisos", {
    baseColorFactor: [0.92, 0.84, 0.73, 0.66],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Primaveras_Paraisos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Faroles_OLED_Ambar_Paraisos", {
    baseColorFactor: [1.0, 0.87, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Strict Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#2A2725");
  const colRiverCobbleA = hexToLinear("#604D42");
  const colRiverCobbleB = hexToLinear("#755E50");
  const colHuellaConc = hexToLinear("#D8CCB9"); // Traditional Ciudad Granja concrete wheel tracks in empedrado!
  const colLaneWhite = hexToLinear("#F2ECE0");
  const colTrafficAmber = hexToLinear("#F0A830");
  const colOrange = hexToLinear("#FF6B00");
  const colBanqueta = hexToLinear("#E6DAC7");
  const colCurb = hexToLinear("#F1E8DA");
  const colBoardConcrete = hexToLinear("#D7CBB8");
  const colCanteraRosa = hexToLinear("#D8A383");
  const colCanteraDorado = hexToLinear("#DFC195");
  const colTravertine = hexToLinear("#F0E6D6");
  const colQuintaBrick = hexToLinear("#A84B30");
  const colTejaRed = hexToLinear("#B85435");
  const colOchre = hexToLinear("#D8914E");
  const colParota = hexToLinear("#643E25");
  const colBronze = hexToLinear("#312924");
  const colBrass = hexToLinear("#CA9748");
  const colSilverWarm = hexToLinear("#D5CEC4");
  const colGlassTint = hexToLinear("#5C4B3B");
  const colWarmWindow = hexToLinear("#FFB74D");
  const colAzoteaWhite = hexToLinear("#EFECE4");
  const colAzoteaRed = hexToLinear("#AD4C31");
  const colTinacoBlack = hexToLinear("#201E1C");
  const colTinacoSand = hexToLinear("#D7C29E");
  const colTrunk = hexToLinear("#4D3525");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#48825B");
  // Sunlit Zero-Blue Jacaranda blossom hues (R > B strictly!)
  const colJacarandaDeep = hexToLinear("#AE5080");
  const colJacarandaBright = hexToLinear("#C66690");

  const partNodeMap = new Map();

  // =========================================================================
  // 1. road_cobble_asphalt — Authentic Ciudad Granja River-Cobblestone (Empedrado)
  //    Boulevard with Concrete Wheel-Track Runners (Huellas) & Garden Camellon (minY = 0.000m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mbRoad = grp.addPrimitive(matCobbleRoad, "paraisos_river_cobble_boulevard");
    const mbMark = grp.addPrimitive(matBanqueta, "paraisos_crosswalks_camellon");
    const mbMetal = grp.addPrimitive(matBronze, "paraisos_vintage_lamps_drains");
    const mbGlow = grp.addPrimitive(matGlow, "paraisos_boulevard_lanterns");

    // Front (+Z) Calzada de los Paraisos cobblestone avenue: X in [-28, 28], Z in [14.15, 22.30]
    addHorizontalReliefGrid(mbRoad, -28.0, 28.0, 14.15, 22.30, 120, 28, (x, z, u, v) => {
      const border = (u === 0 || u === 1 || v === 0 || v === 1);
      const crown = Math.sin(Math.PI * clamp((z - 14.15) / 6.5, 0, 1)) * 0.028;
      // Smooth concrete wheel-runner strips ("huellas de concreto") embedded in river cobblestone!
      const isWheelRunner =
        Math.abs(z - 16.05) < 0.34 ||
        Math.abs(z - 17.65) < 0.34 ||
        Math.abs(z - 19.20) < 0.34;
      if (isWheelRunner) {
        const joint = Math.abs(((x % 1.8) + 1.8) % 1.8 - 0.9) > 0.85 ? -0.003 : 0.003;
        return {
          y: border ? 0.0 : Math.max(0.0, crown + joint),
          color: colHuellaConc,
          ao: 1.0,
        };
      }
      // Sculpted 3D rounded river-cobblestone relief
      const stoneWave = Math.sin(x * 14.5 + Math.sin(z * 5.0) * 0.6) * Math.sin(z * 14.5);
      const bump = Math.max(0, stoneWave) * 0.011;
      const checker = ((Math.floor(x * 2.5) + Math.floor(z * 2.3)) & 1) === 0;
      return {
        y: border ? 0.0 : Math.max(0.0, crown + bump),
        color: checker ? colRiverCobbleA : colRiverCobbleB,
        ao: stoneWave < -0.3 ? 0.86 : 0.99,
      };
    }, { groundY: 0.0, aoStrength: 0.18 });

    // Rear (-Z) asphalt lane & East/West side-street cobblestone returns
    addHorizontalReliefGrid(mbRoad, -28.0, 28.0, -14.20, -12.15, 64, 8, (x, z, u, v) => ({
      y: (v === 0 || v === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.018,
      color: colAsphalt,
      ao: 0.96,
    }), { groundY: 0.0, aoStrength: 0.18 });

    for (const [xA, xB] of [[-28.0, -26.15], [26.15, 28.0]]) {
      addHorizontalReliefGrid(mbRoad, xA, xB, -12.20, 14.20, 8, 44, (x, z, u) => {
        const bump = Math.max(0, Math.sin(x * 13.0) * Math.sin(z * 13.0)) * 0.008;
        return {
          y: (u === 0 || u === 1) ? 0.0 : 0.012 + bump,
          color: colRiverCobbleA,
          ao: 0.98,
        };
      }, { groundY: 0.0, aoStrength: 0.18 });
    }

    // Cantera-framed crosswalk stripes at West (-24.4), Central (-5.6), and East (+24.4)
    for (const cxw of [-24.4, -5.6, 24.4]) {
      for (let k = 0; k < 7; k++) {
        mbMark.addBox(cxw, 0.032, 14.65 + k * 0.78, 2.30, 0.014, 0.40, colLaneWhite, {
          skipBottom: true,
          groundY: 0.0,
        });
      }
    }

    // 6 Curbside storm-drain grates along gutter (Z = 14.36)
    for (const gx of [-18.0, -9.5, -2.2, 2.2, 9.5, 18.0]) {
      mbMetal.addBox(gx, 0.014, 14.36, 0.90, 0.022, 0.42, colBronze, { skipBottom: true, groundY: 0.0 });
      for (let b = -3; b <= 3; b++) {
        mbMetal.addBox(gx + b * 0.11, 0.026, 14.36, 0.032, 0.008, 0.36, colSilverWarm, { skipBottom: true, groundY: 0.0 });
      }
    }

    // Calzada de los Paraisos Cantera-Curbed Garden Camellon Median (Z in [20.75, 22.20], X in [-25.5, 25.5])
    addHorizontalReliefGrid(mbMark, -25.5, 25.5, 20.75, 22.20, 56, 6, (x, z, u, v) => {
      const edge = Math.min(u * 26, (1 - u) * 26, v * 3.5, (1 - v) * 3.5, 1.0);
      const y = 0.01 + 0.18 * clamp(edge, 0, 1);
      const isCurb = v <= 0.18 || v >= 0.82 || u <= 0.025 || u >= 0.975;
      return { y, color: isCurb ? colCanteraRosa : colJade, ao: 1.0 };
    }, { groundY: 0.0 });

    // 6 Ciudad Granja Cast-Bronze Twin-Lantern Boulevard Posts along Camellon
    for (let i = 0; i < 6; i++) {
      const lx = -21.0 + i * 8.4;
      const lz = 21.48;
      mbMetal.addLathe(lx, 0.18, lz, [[0.24, 0.0], [0.20, 0.24], [0.14, 0.44], [0.12, 0.72]], 12, colBronze, { groundY: 0.18 });
      mbMetal.addCylinder(lx, 0.88, lz, 0.10, 0.072, 4.70, 12, colBronze, { flutes: 8, rings: 3, groundY: 0.18 });
      for (const sz of [-1, 1]) {
        mbMetal.addTube([
          [lx, 5.25, lz],
          [lx, 5.65, lz + sz * 0.58],
          [lx, 5.55, lz + sz * 1.06],
        ], 0.032, 7, colBronze, { groundY: 5.2 });
        mbGlow.addLathe(lx, 5.22, lz + sz * 1.06, [
          [0.05, 0.0], [0.16, 0.14], [0.14, 0.32], [0.03, 0.38],
        ], 8, colWarmWindow, { aoStrength: 0.03, groundY: 5.2 });
      }
    }

    partNodeMap.set("road_cobble_asphalt", scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Continuous 0.160m Banquetas, ADA Ramps, Cocheras & Benches
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbConc = grp.addPrimitive(matBanqueta, "paraisos_banqueta_016m_slabs");
    const mbTactile = grp.addPrimitive(matGlow, "paraisos_tactile_domes");
    const mbBronze = grp.addPrimitive(matBronze, "paraisos_bollards_benches");

    const evalSidewalkY = (x, z, curbDist) => {
      if (curbDist <= 0.0) return 0.0;
      let h = curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160;

      // 3 ADA wheelchair curb-cut ramps: West (-24.4, 13.5), Central (-5.6, 13.6), East (+24.4, 13.5)
      for (const [rx, rz] of [[-24.4, 13.5], [-5.6, 13.6], [24.4, 13.5]]) {
        const d = Math.hypot((x - rx) * 0.85, (z - rz) * 0.90);
        if (d < 1.50) {
          h = Math.min(h, 0.160 * clamp((d - 0.34) / 1.16, 0.04, 1.0));
        }
      }

      // 2 Recessed sloped vehicular cocheras on +Z at X = -20.2 and X = +20.2 (Z = 14.2 -> 10.0)
      for (const cxCoch of [-20.2, 20.2]) {
        const dx = Math.abs(x - cxCoch);
        if (z >= 10.0 && dx < 2.25) {
          const acrossZ = clamp((14.2 - z) / 3.4, 0.04, 1.0);
          const wing = dx > 1.55 ? (dx - 1.55) / 0.70 : 0.0;
          h = Math.min(h, 0.160 * clamp(Math.max(acrossZ, wing), 0.04, 1.0));
        }
      }

      const gx = Math.abs(((x % 1.20) + 1.20) % 1.20 - 0.60);
      const gz = Math.abs(((z % 1.20) + 1.20) % 1.20 - 0.60);
      if (h > 0.145 && (gx > 0.56 || gz > 0.56)) h -= 0.004;
      return h;
    };

    addHorizontalReliefGrid(mbConc, -26.2, 26.2, 10.0, 14.2, 116, 16, (x, z) => {
      const curbDist = Math.min(26.2 - Math.abs(x), 14.2 - z);
      const y = evalSidewalkY(x, z, curbDist);
      let col = colBanqueta;
      if (curbDist < 0.24) col = colCurb;
      else if (Math.abs(x) < 1.45) col = colTravertine;
      else if (Math.abs(z - 11.95) < 0.30) col = colQuintaBrick; // Brick heritage trim band!
      return { y, color: col, ao: 1.0 };
    }, { groundY: 0.0 });

    for (const [xA, xB, sign] of [[-26.2, -24.5, -1], [24.5, 26.2, 1]]) {
      addHorizontalReliefGrid(mbConc, xA, xB, -12.2, 10.0, 8, 44, (x, z) => {
        const curbDist = sign < 0 ? (x - (-26.2)) : (26.2 - x);
        const y = evalSidewalkY(x, z, curbDist);
        return { y, color: curbDist < 0.22 ? colCurb : colBanqueta, ao: 0.98 };
      }, { groundY: 0.0 });
    }
    addHorizontalReliefGrid(mbConc, -24.5, 24.5, -12.2, -10.5, 72, 6, (x, z) => {
      const curbDist = z - (-12.2);
      const y = curbDist <= 0 ? 0.0 : (curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160);
      return { y, color: curbDist < 0.22 ? colCurb : colBanqueta, ao: 0.98 };
    }, { groundY: 0.0 });

    // 3D Yellow tactile truncated-dome mats + fluted bollards at all 3 ADA ramps
    for (const [rx, rz] of [[-24.4, 13.75], [-5.6, 13.80], [24.4, 13.75]]) {
      mbTactile.addBox(rx, 0.055, rz, 1.18, 0.020, 0.56, colTrafficAmber, { skipBottom: true, aoStrength: 0.06 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbTactile.addCylinder(rx + dx * 0.14, 0.065, rz + dz * 0.15, 0.026, 0.017, 0.014, 6, colWarmWindow, {
            capBottom: false,
            aoStrength: 0.05,
          });
        }
      }
      for (const bOff of [-0.92, 0.92]) {
        mbBronze.addCylinder(rx + bOff, 0.15, rz - 0.35, 0.095, 0.08, 0.82, 12, colBronze, { flutes: 6, groundY: 0.15 });
        mbTactile.addRing(rx + bOff, 0.78, rz - 0.35, 0.078, 0.092, 0.055, 10, colWarmWindow, { aoStrength: 0.04 });
      }
    }

    // 4 Parota-wood & cantera boulevard benches along Z = 11.40 (clear of X=0 entrance!)
    for (const bx of [-13.5, -7.8, 7.8, 13.5]) {
      const bz = 11.40;
      mbConc.addBox(bx - 0.62, 0.36, bz, 0.24, 0.40, 0.48, colCanteraRosa, { groundY: 0.16 });
      mbConc.addBox(bx + 0.62, 0.36, bz, 0.24, 0.40, 0.48, colCanteraRosa, { groundY: 0.16 });
      for (let s = 0; s < 4; s++) {
        mbBronze.addBox(bx, 0.58, bz - 0.16 + s * 0.11, 1.72, 0.038, 0.085, colParota, { groundY: 0.16 });
      }
      mbBronze.addTube([
        [bx - 0.75, 0.58, bz - 0.22],
        [bx - 0.75, 0.98, bz - 0.26],
        [bx + 0.75, 0.98, bz - 0.26],
        [bx + 0.75, 0.58, bz - 0.22],
      ], 0.024, 6, colBronze, { groundY: 0.5 });
    }

    partNodeMap.set("banqueta_016m_curbs", scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main — Exact (localX: 0.0, localZ: 10.0, widthM: 2.6, heightM: 3.2, hollowDepthM: 5.0)
  //    Board-Formed Concrete & Parota Cantilevered Portal — 100% OPEN X in [-1.30, +1.30], Y in [0.16, 3.36]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbStone = grp.addPrimitive(matCantera, "paraisos_portal_concrete_cantera");
    const mbWoodMetal = grp.addPrimitive(matBronze, "paraisos_portal_parota_canopy");
    const mbGlass = grp.addPrimitive(matGlass, "paraisos_portal_open_doors");
    const mbGlow = grp.addPrimitive(matGlow, "paraisos_portal_soffit_lights");

    const ex = 0.0;
    const ez = 10.0;

    mbStone.addBox(ex, 0.163, ez, 2.78, 0.008, 0.68, colTravertine, { skipBottom: true, groundY: 0.16 });
    mbWoodMetal.addBox(ex, 0.168, ez + 0.20, 2.58, 0.006, 0.08, colBrass, { skipBottom: true, groundY: 0.16 });

    // Flanking fluted architectural concrete & parota-clad piers OUTSIDE [-1.30, +1.30] (at X = +-1.66)
    for (const sx of [-1, 1]) {
      const px = sx * 1.66;
      mbStone.addLathe(px, 0.16, ez + 0.24, [
        [0.35, 0.00], [0.35, 0.24], [0.29, 0.30], [0.25, 0.44], [0.22, 0.50],
      ], 16, colCanteraRosa, { groundY: 0.16 });
      mbStone.addCylinder(px, 0.66, ez + 0.24, 0.22, 0.195, 2.50, 16, colBoardConcrete, {
        flutes: 14,
        fluteDepth: 0.085,
        rings: 4,
        groundY: 0.16,
      });
      mbStone.addLathe(px, 3.16, ez + 0.24, [
        [0.195, 0.00], [0.25, 0.10], [0.31, 0.22], [0.34, 0.32],
      ], 16, colCanteraRosa, { groundY: 3.1 });
      mbStone.addBox(sx * 1.38, 1.82, ez - 0.16, 0.14, 3.32, 0.78, colTravertine, { groundY: 0.16 });
    }

    // Cantilevered Parota-slat & dark-bronze marquee canopy strictly ABOVE Y = 3.46m!
    mbStone.addBox(ex, 3.66, ez + 0.08, 4.04, 0.40, 0.88, colBoardConcrete, { groundY: 3.4 });
    mbWoodMetal.addBox(ex, 3.58, ez + 1.12, 3.92, 0.14, 2.08, colBronze, { groundY: 3.5 });
    for (let s = 0; s < 9; s++) {
      mbWoodMetal.addBox(-1.60 + s * 0.40, 3.50, ez + 1.12, 0.22, 0.04, 1.92, colParota, { groundY: 3.4 });
    }
    for (const sx of [-1, 1]) {
      mbWoodMetal.addTube([[sx * 1.76, 3.64, ez + 2.02], [sx * 1.76, 4.88, ez + 0.08]], 0.024, 8, colBrass, {
        groundY: 3.6,
      });
    }
    for (const lx of [-1.0, 0.0, 1.0]) {
      mbGlow.addCylinder(lx, 3.47, ez + 1.15, 0.09, 0.09, 0.02, 12, colWarmWindow, { aoStrength: 0.03 });
    }
    mbGlow.addBox(ex, 3.58, ez + 2.17, 2.60, 0.07, 0.03, colOrange, { aoStrength: 0.03, groundY: 3.5 });

    // Inward-swung 90-degree OPEN frameless glass doors tucked at X = +-1.29 (Z = 9.92 -> 8.72)
    for (const sx of [-1, 1]) {
      const dx = sx * 1.29;
      mbGlass.addBox(dx, 1.74, ez - 0.60, 0.035, 3.06, 1.16, colGlassTint, { groundY: 0.16 });
      mbWoodMetal.addBox(dx, 0.23, ez - 0.60, 0.055, 0.12, 1.18, colBrass, { groundY: 0.16 });
      mbWoodMetal.addBox(dx, 3.24, ez - 0.60, 0.055, 0.10, 1.18, colBrass, { groundY: 3.0 });
      mbWoodMetal.addTube([[dx - sx * 0.035, 1.12, ez - 1.02], [dx - sx * 0.035, 2.16, ez - 1.02]], 0.016, 8, colBrass, {
        groundY: 1.0,
      });
    }

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row — 5 Ciudad Granja Heritage Quinta + Contemporary Loft Volumes at Z = +10.00m
  //    Includes 5.6m-deep (>= 5.0m) Furnished Hollow Ground-Floor Lobby behind (0.0, 10.0)!
  // =========================================================================
  const rowBuildings = [
    { name: "B1_Quinta_Paraisos_Brick", x0: -24.5, x1: -15.0, z0: -10.5, z1: 10.0, topY: 12.0, wallCol: colQuintaBrick, trimCol: colCanteraDorado, whiteRoof: false },
    { name: "B2_BoardConcrete_Lofts", x0: -15.0, x1: -5.5, z0: -10.5, z1: 10.0, topY: 15.4, wallCol: colBoardConcrete, trimCol: colParota, whiteRoof: true },
    { name: "B3_Paraisos_167_Flagship", x0: -5.5, x1: 5.5, z0: -10.5, z1: 10.0, topY: 16.6, wallCol: colTravertine, trimCol: colCanteraRosa, whiteRoof: true },
    { name: "B4_Casona_Cantera_Dorado", x0: 5.5, x1: 15.0, z0: -10.5, z1: 10.0, topY: 13.0, wallCol: colCanteraDorado, trimCol: colTravertine, whiteRoof: false },
    { name: "B5_Torre_Jardin_Paraisos", x0: 15.0, x1: 24.5, z0: -10.5, z1: 10.0, topY: 15.8, wallCol: colOchre, trimCol: colTravertine, whiteRoof: true },
  ];

  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbFront = grp.addPrimitive(matCantera, "paraisos_front_facades");
    const mbRearFlank = grp.addPrimitive(matBrickTeja, "paraisos_rear_flank_quinta");
    const mbFoyer = grp.addPrimitive(matCantera, "paraisos_hollow_lobby_56m");
    const mbMetal = grp.addPrimitive(matBronze, "paraisos_balconies_railings");
    const mbGlass = grp.addPrimitive(matGlass, "paraisos_storefront_glass");
    const mbGlow = grp.addPrimitive(matGlow, "paraisos_warm_interior_glow");

    const makeFacadeEval = (baseCol, trimCol, bayPitch = 2.45, floorPitch = 3.05) => (s, y) => {
      const localBay = ((s % bayPitch) + bayPitch) % bayPitch;
      const bayFrac = localBay / bayPitch;
      const localFl = (y - 4.00) % floorPitch;
      const flFrac = localFl / floorPitch;

      const isPilaster = bayFrac < 0.13 || bayFrac > 0.87;
      const isBand = flFrac < 0.12 || flFrac > 0.88;
      const isSill = flFrac >= 0.12 && flFrac < 0.19;
      const isWindow = !isPilaster && flFrac >= 0.19 && flFrac <= 0.80 && bayFrac >= 0.20 && bayFrac <= 0.80;

      if (isWindow) {
        const mulS = Math.abs(bayFrac - 0.50) < 0.028;
        const mulY = Math.abs(flFrac - 0.52) < 0.026;
        if (mulS || mulY) return { relief: -0.08, color: colBronze, ao: 0.86 };
        const glow = 0.78 + 0.22 * Math.sin(s * 0.82 + y * 1.12);
        return { relief: -0.18, color: mixRgba(colGlassTint, colWarmWindow, glow > 0.80 ? 0.68 : 0.25), ao: 0.96 };
      }
      if (isSill) return { relief: 0.11, color: trimCol, ao: 1.02 };
      if (isBand) return { relief: 0.08, color: trimCol, ao: 1.0 };
      if (isPilaster) {
        return { relief: 0.07 + Math.sin(bayFrac * Math.PI * 16.0) * 0.018, color: trimCol, ao: 0.98 };
      }
      const course = Math.abs(((y % 0.40) + 0.40) % 0.40 - 0.20) > 0.165 ? -0.015 : 0.0;
      return { relief: 0.02 + course, color: baseCol, ao: 0.97 };
    };

    // ----- A) FURNISHED HOLLOW GROUND-FLOOR LOBBY BEHIND entrance_main (0.0, 10.0) -----
    // Footprint: X in [-4.2, +4.2], Z in [+4.4, +10.0] (5.6m deep >= 5.0m!), Y in [0.16, 3.92]
    addHorizontalReliefGrid(mbFoyer, -4.2, 4.2, 4.4, 10.0, 22, 16, (x, z) => {
      const tx = Math.abs(((x % 0.68) + 0.68) % 0.68 - 0.34);
      const tz = Math.abs(((z % 0.68) + 0.68) % 0.68 - 0.34);
      const groove = (tx > 0.30 || tz > 0.30) ? -0.003 : 0.0;
      const checker = ((Math.floor(x / 0.68) + Math.floor(z / 0.68)) & 1) === 0;
      return { y: 0.162 + groove, color: checker ? colTravertine : colCanteraRosa, ao: 0.95 };
    }, { groundY: 0.16 });

    addHorizontalReliefGrid(mbFoyer, -4.2, 4.2, 4.4, 10.0, 16, 12, (x) => {
      const slat = Math.abs(((x % 0.42) + 0.42) % 0.42 - 0.21) < 0.06;
      return { y: slat ? 3.84 : 3.92, color: slat ? colParota : colTravertine, ao: 0.92 };
    }, { flipDown: true, groundY: 3.6 });

    addVerticalFacadeRelief(mbFoyer, "+Z", 4.42, -4.2, 4.2, 0.16, 3.90, 26, 10, (x, y) => {
      const slat = Math.sin(x * 24.0) * 0.022;
      const panel = Math.abs(x) < 1.30 && y > 1.2 && y < 3.1;
      return {
        relief: panel ? 0.05 : 0.02 + Math.max(0, slat),
        color: panel ? colCanteraDorado : (slat > 0 ? colParota : colTravertine),
        ao: 0.90,
      };
    }, { groundY: 0.16 });
    addVerticalFacadeRelief(mbFoyer, "+X", -4.18, 4.4, 9.95, 0.16, 3.90, 16, 8, (z) => ({
      relief: 0.02 + Math.max(0, Math.sin(z * 18.0) * 0.018),
      color: colBoardConcrete,
      ao: 0.88,
    }), { groundY: 0.16 });
    addVerticalFacadeRelief(mbFoyer, "-X", 4.18, 4.4, 9.95, 0.16, 3.90, 16, 8, (z) => ({
      relief: 0.02 + Math.max(0, Math.sin(z * 18.0) * 0.018),
      color: colBoardConcrete,
      ao: 0.88,
    }), { groundY: 0.16 });

    // Concierge desk (X = -2.85) + Lounge sofa & marble table (X = +2.85) + flush backlit rear plaque (Z = 4.47)
    mbFoyer.addBox(-2.85, 0.68, 6.60, 0.88, 1.04, 2.35, colParota, { groundY: 0.16 });
    mbFoyer.addBox(-2.85, 1.23, 6.60, 1.00, 0.06, 2.46, colTravertine, { groundY: 1.0 });
    mbGlow.addBox(-2.39, 0.28, 6.60, 0.03, 0.08, 2.20, colWarmWindow, { aoStrength: 0.04 });
    mbRearFlank.addBox(3.35, 0.44, 7.00, 0.78, 0.42, 2.30, colQuintaBrick, { groundY: 0.16 });
    mbRearFlank.addBox(3.68, 0.82, 7.00, 0.20, 0.56, 2.30, colTejaRed, { groundY: 0.16 });
    mbFoyer.addCylinder(2.42, 0.16, 7.00, 0.18, 0.14, 0.38, 14, colBrass, { groundY: 0.16 });
    mbFoyer.addCylinder(2.42, 0.54, 7.00, 0.50, 0.50, 0.05, 18, colTravertine, { groundY: 0.5 });

    mbMetal.addBox(0.0, 2.10, 4.45, 1.54, 1.28, 0.04, colBrass, { groundY: 1.5 });
    mbGlow.addBox(0.0, 2.10, 4.47, 1.40, 1.14, 0.04, colWarmWindow, { aoStrength: 0.04, groundY: 1.5 });
    for (const exOff of [-0.44, 0.44]) {
      mbMetal.addBox(2.75 + exOff, 1.34, 4.48, 0.82, 2.32, 0.05, colBrass, { groundY: 0.16 });
    }
    // 6 High-clearance pendant ring lamps (bottom > 3.50m!)
    for (const px of [-2.6, 0.0, 2.6]) {
      for (const pz of [5.8, 8.2]) {
        mbMetal.addCylinder(px, 3.56, pz, 0.02, 0.02, 0.34, 8, colBrass, { groundY: 3.5 });
        mbMetal.addRing(px, 3.54, pz, 0.28, 0.33, 0.05, 16, colBrass, { groundY: 3.5 });
        mbGlow.addSphere(px, 3.56, pz, 0.12, 0.10, 0.12, 8, 12, colWarmWindow, { aoStrength: 0.03 });
      }
    }

    // ----- B) +Z GROUND-FLOOR FACADE AT EXACT Z = +10.00m (100% OPEN AT [-1.42, +1.42]!) -----
    const buildGroundZ10 = (xA, xB, wallCol, trimCol, cocheraX = null) => {
      const cols = Math.max(10, Math.round((xB - xA) * 3.6));
      addVerticalFacadeRelief(mbFront, "+Z", 10.0, xA, xB, 0.16, 4.00, cols, 12, (x, y) => {
        if (cocheraX !== null && Math.abs(x - cocheraX) < 1.75 && y < 2.95) {
          const slat = Math.sin(y * 36.0) * 0.025;
          return { relief: -0.36 + slat, color: colParota, ao: 0.78 };
        }
        const edgePier = (x - xA < 0.50) || (xB - x < 0.50);
        const midPier = Math.abs(((x - xA) % 3.15) - 1.575) > 1.28;
        const plinth = y < 0.66;
        const frieze = y > 3.40;
        if (edgePier || midPier || plinth || frieze) {
          const groove = Math.abs(((y % 0.40) + 0.40) % 0.40 - 0.20) > 0.17 ? -0.015 : 0.03;
          return { relief: plinth ? 0.06 : groove, color: (plinth || frieze) ? trimCol : wallCol, ao: 0.98 };
        }
        const mullion = Math.abs(((x - xA) % 1.575) - 0.78) < 0.045 || Math.abs(y - 2.65) < 0.045;
        if (mullion) return { relief: -0.06, color: colBronze, ao: 0.88 };
        return { relief: -0.16, color: mixRgba(colGlassTint, colWarmWindow, 0.46), ao: 0.95 };
      }, { groundY: 0.16 });
    };

    buildGroundZ10(-24.50, -15.00, colQuintaBrick, colCanteraDorado, -20.2);
    buildGroundZ10(-15.00, -5.50, colBoardConcrete, colParota, null);
    buildGroundZ10(-5.50, -1.42, colTravertine, colCanteraRosa, null);
    addVerticalFacadeRelief(mbFront, "+Z", 10.0, -1.42, 1.42, 3.46, 4.00, 10, 3, () => ({
      relief: 0.03,
      color: colCanteraRosa,
      ao: 0.98,
    }), { groundY: 3.4 });
    buildGroundZ10(1.42, 5.50, colTravertine, colCanteraRosa, null);
    buildGroundZ10(5.50, 15.00, colCanteraDorado, colTravertine, null);
    buildGroundZ10(15.00, 24.50, colOchre, colTravertine, 20.2);

    // Colonial-Ciudad-Granja arched gallery on B4 (+5.5..+15.0) & pitched barrel-tile eave on B1 Quinta (-24.5..-15.0)!
    mbRearFlank.addArcadeRow(10.25, 0.16, 10.18, 3, 2.75, 3.72, 0.36, 0.46, colCanteraDorado, {
      segs: 12,
      groundY: 0.16,
    });
    mbRearFlank.addPitchedTileRoof(-19.75, 12.0, 9.25, 9.2, 0.72, 1.75, colTejaRed, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.40,
      groundY: 12.0,
    });

    for (const [gx0, gx1] of [[-14.2, -6.3], [-4.8, -2.0], [2.0, 4.8], [15.6, 18.0]]) {
      mbGlass.addBox((gx0 + gx1) * 0.5, 2.02, 9.93, gx1 - gx0, 2.52, 0.03, colGlassTint, { groundY: 0.7 });
    }

    // ----- C) UPPER STORIES ON +Z, -Z, -X, +X -----
    for (const b of rowBuildings) {
      const spanX = b.x1 - b.x0;
      const cols = Math.round(spanX * 4.4);
      const rowsFront = Math.round((b.topY - 4.0) * 3.8);
      const rowsRear = Math.round((b.topY - 0.16) * 3.5);

      addVerticalFacadeRelief(mbFront, "+Z", 10.0, b.x0, b.x1, 4.0, b.topY, cols, rowsFront, makeFacadeEval(b.wallCol, b.trimCol, 2.38, 3.05), { groundY: 0.16 });
      addVerticalFacadeRelief(mbRearFlank, "-Z", -10.5, b.x0, b.x1, 0.16, b.topY, cols, rowsRear, makeFacadeEval(b.wallCol, b.trimCol, 2.45, 3.08), { groundY: 0.16 });
      mbRearFlank.addCorniceProfile((b.x0 + b.x1) * 0.5, b.topY - 0.40, -0.25, spanX, 0.34, null, b.trimCol, {
        wrapRect: [spanX, 20.5],
        height: 0.40,
        groundY: b.topY - 1.0,
      });
    }

    addVerticalFacadeRelief(mbRearFlank, "-X", -24.5, -10.5, 10.0, 0.16, 12.0, 62, 42, makeFacadeEval(colQuintaBrick, colCanteraDorado, 2.55, 3.00), { groundY: 0.16 });
    addVerticalFacadeRelief(mbRearFlank, "+X", 24.5, -10.5, 10.0, 0.16, 15.8, 62, 50, makeFacadeEval(colOchre, colTravertine, 2.55, 3.08), { groundY: 0.16 });

    // Party walls between variable-height row buildings
    mbRearFlank.addBox(-15.0, 13.7, -0.25, 0.36, 3.45, 20.4, colBoardConcrete, { groundY: 11.9 });
    mbRearFlank.addBox(-5.5, 16.0, -0.25, 0.36, 1.25, 20.4, colTravertine, { groundY: 15.3 });
    mbRearFlank.addBox(5.5, 14.8, -0.25, 0.36, 3.65, 20.4, colTravertine, { groundY: 12.9 });
    mbRearFlank.addBox(15.0, 14.4, -0.25, 0.36, 2.85, 20.4, colOchre, { groundY: 12.9 });

    // 22 Cantilevered Balconies across all 4 row facades
    const addParaisosBalcony = (bx, by, bz, side, widthSpan) => {
      const depth = 0.90;
      const isZ = side === "+Z" || side === "-Z";
      const dir = (side === "+Z" || side === "+X") ? 1 : -1;
      const cx = isZ ? bx : bx + dir * (depth * 0.5);
      const cz = isZ ? bz + dir * (depth * 0.5) : bz;

      mbRearFlank.addBox(cx, by, cz, isZ ? widthSpan : depth, 0.16, isZ ? depth : widthSpan, colTravertine, { groundY: by - 0.5 });
      for (const bOff of [-widthSpan * 0.36, widthSpan * 0.36]) {
        const kx = isZ ? bx + bOff : bx + dir * 0.32;
        const kz = isZ ? bz + dir * 0.32 : bz + bOff;
        mbRearFlank.addBox(kx, by - 0.20, kz, isZ ? 0.18 : 0.60, 0.26, isZ ? 0.60 : 0.18, colCanteraRosa, { groundY: by - 0.5 });
      }

      const railY = by + 0.98;
      const rOut = depth - 0.08;
      const railPts = isZ
        ? [
            [bx - widthSpan * 0.48, railY, bz + dir * 0.05],
            [bx - widthSpan * 0.48, railY, bz + dir * rOut],
            [bx + widthSpan * 0.48, railY, bz + dir * rOut],
            [bx + widthSpan * 0.48, railY, bz + dir * 0.05],
          ]
        : [
            [bx + dir * 0.05, railY, bz - widthSpan * 0.48],
            [bx + dir * rOut, railY, bz - widthSpan * 0.48],
            [bx + dir * rOut, railY, bz + widthSpan * 0.48],
            [bx + dir * 0.05, railY, bz + widthSpan * 0.48],
          ];
      mbMetal.addTube(railPts, 0.025, 6, colBronze, { groundY: by });

      const nBars = Math.max(5, Math.round(widthSpan / 0.24));
      for (let i = 0; i <= nBars; i++) {
        const t = -0.46 + (0.92 * i) / nBars;
        const px = isZ ? bx + widthSpan * t : bx + dir * rOut;
        const pz = isZ ? bz + dir * rOut : bz + widthSpan * t;
        mbMetal.addCylinder(px, by + 0.08, pz, 0.013, 0.013, 0.90, 5, colBronze, {
          capTop: false,
          capBottom: false,
          groundY: by,
        });
      }
      mbGlow.addSphere(isZ ? bx : bx + dir * 0.14, by + 2.02, isZ ? bz + dir * 0.14 : bz, 0.07, 0.09, 0.07, 6, 8, colWarmWindow, {
        aoStrength: 0.04,
      });
    };

    for (const bx of [-19.8, -10.2, 0.0, 10.2, 19.8]) {
      addParaisosBalcony(bx, 7.1, 10.0, "+Z", bx === 0.0 ? 3.40 : 2.35);
      addParaisosBalcony(bx, 10.1, 10.0, "+Z", bx === 0.0 ? 3.40 : 2.35);
    }
    for (const bx of [-10.2, 0.0, 19.8]) addParaisosBalcony(bx, 13.2, 10.0, "+Z", 2.35);
    for (const bx of [-19.5, -10.0, 0.0, 10.0, 19.5]) addParaisosBalcony(bx, 7.1, -10.5, "-Z", 2.35);
    for (const bz of [-4.5, 4.5]) {
      addParaisosBalcony(-24.5, 7.1, bz, "-X", 2.30);
      addParaisosBalcony(24.5, 7.1, bz, "+X", 2.30);
    }

    partNodeMap.set("facade_buildings_row", scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops — Waterproof Membranes, Parapets, Tinacos, Solar, HVAC & Domos
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbDeck = grp.addPrimitive(matBrickTeja, "paraisos_azotea_membranes");
    const mbParapet = grp.addPrimitive(matCantera, "paraisos_parapets_bulkheads");
    const mbEquip = grp.addPrimitive(matBronze, "paraisos_tinacos_solar_hvac");
    const mbDome = grp.addPrimitive(matGlass, "paraisos_skylights");

    for (let idx = 0; idx < rowBuildings.length; idx++) {
      const b = rowBuildings[idx];
      const yR = b.topY;
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = -0.25;
      const wx = b.x1 - b.x0;
      const dz = 20.5;
      const deckCol = b.whiteRoof ? colAzoteaWhite : colAzoteaRed;

      addHorizontalReliefGrid(mbDeck, b.x0 + 0.30, b.x1 - 0.30, b.z0 + 0.30, b.z1 - 0.30, 14, 18, (x, z, u, v) => {
        const slope = 0.05 * (Math.abs(u - 0.5) + Math.abs(v - 0.5));
        const seam = Math.abs(((z % 1.1) + 1.1) % 1.1 - 0.55) > 0.51 ? 0.008 : 0.0;
        return { y: yR + slope + seam, color: deckCol, ao: 1.0 };
      }, { groundY: yR });

      const pH = 1.02;
      const pT = 0.30;
      mbParapet.addBox(cx, yR + pH * 0.5, b.z1 - pT * 0.5, wx, pH, pT, b.wallCol, { groundY: yR });
      mbParapet.addBox(cx, yR + pH * 0.5, b.z0 + pT * 0.5, wx, pH, pT, b.wallCol, { groundY: yR });
      mbParapet.addBox(b.x0 + pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, b.wallCol, { groundY: yR });
      mbParapet.addBox(b.x1 - pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, b.wallCol, { groundY: yR });
      mbParapet.addBox(cx, yR + pH + 0.04, b.z1 - pT * 0.5, wx + 0.06, 0.08, pT + 0.08, b.trimCol, { groundY: yR + pH });
      mbParapet.addBox(cx, yR + pH + 0.04, b.z0 + pT * 0.5, wx + 0.06, 0.08, pT + 0.08, b.trimCol, { groundY: yR + pH });

      // Stair bulkhead + Ribbed Rotoplas Tinaco + Solar Water Heater + HVAC + Domo
      mbParapet.addBox(cx - 1.5, yR + 1.20, -5.2, 2.7, 2.40, 2.5, colTravertine, { groundY: yR });
      mbDeck.addBox(cx + 1.8, yR + 0.32, -5.4, 1.40, 0.64, 1.40, colTejaRed, { groundY: yR });
      mbEquip.addLathe(cx + 1.8, yR + 0.64, -5.4, [
        [0.00, 0.00], [0.54, 0.00], [0.56, 0.18], [0.53, 0.24],
        [0.57, 0.38], [0.53, 0.46], [0.57, 0.64], [0.53, 0.72],
        [0.56, 0.96], [0.44, 1.16], [0.22, 1.24], [0.22, 1.32], [0.00, 1.34],
      ], 18, idx % 2 === 0 ? colTinacoBlack : colTinacoSand, { groundY: yR + 0.64 });

      const sx = cx + 1.6;
      const sz = 1.5;
      mbEquip.addTube([[sx - 0.68, yR + 0.88, sz - 0.5], [sx + 0.68, yR + 0.88, sz - 0.5]], 0.18, 14, colSilverWarm, { groundY: yR });
      for (let t = 0; t < 8; t++) {
        const tx = sx - 0.56 + t * 0.16;
        mbEquip.addTube([[tx, yR + 0.80, sz - 0.4], [tx, yR + 0.20, sz + 0.78]], 0.026, 6, colBronze, { groundY: yR });
      }

      mbEquip.addBox(cx - 1.6, yR + 0.48, 3.2, 1.65, 0.90, 1.15, colSilverWarm, { groundY: yR });
      mbEquip.addRing(cx - 1.6, yR + 0.94, 3.2, 0.30, 0.38, 0.05, 14, colBronze, { groundY: yR + 0.9 });
      mbDome.addLathe(cx, yR + 0.18, 5.8, [[1.15, 0.0], [0.68, 0.34], [0.0, 0.54]], 4, colWarmWindow, {
        phase: Math.PI / 4,
        groundY: yR,
      });
    }

    partNodeMap.set("azotea_rooftops", scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 6. tree_wells_jacaranda — Off-Asphalt Stone Tree Wells & Ciudad Granja Jacarandas!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbWell = grp.addPrimitive(matCantera, "paraisos_cantera_tree_wells");
    const mbGrate = grp.addPrimitive(matBronze, "paraisos_tree_grates");
    const mbJacaranda = grp.addPrimitive(matBotanical, "paraisos_jacaranda_canopies");

    const treeSpots = [
      [-16.0, 12.60],
      [-10.8, 12.60],
      [-4.2, 12.60],
      [4.2, 12.60],
      [10.8, 12.60],
      [16.0, 12.60],
      [-25.35, 3.50],
      [25.35, 3.50],
    ];

    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz] = treeSpots[i];
      const rWell = i < 6 ? 0.84 : 0.66;

      mbWell.addLathe(tx, 0.158, tz, [
        [rWell * 0.62, 0.02],
        [rWell * 0.88, 0.02],
        [rWell, 0.10],
        [rWell, 0.24],
        [rWell * 0.86, 0.26],
        [rWell * 0.72, 0.24],
        [rWell * 0.72, 0.06],
      ], 16, colCanteraRosa, { groundY: 0.16 });

      mbGrate.addRing(tx, 0.18, tz, 0.28, rWell * 0.71, 0.025, 14, colBronze, { groundY: 0.16 });
      for (let p = 0; p < 6; p++) {
        const pa = (Math.PI * 2 * p) / 6 + i * 0.45;
        mbJacaranda.addCylinder(
          tx + Math.cos(pa) * (rWell * 0.48),
          0.205,
          tz + Math.sin(pa) * (rWell * 0.48),
          0.09,
          0.07,
          0.015,
          6,
          colJacarandaBright,
          { capBottom: false, groundY: 0.16 }
        );
      }

      const treeH = (i < 6 ? 7.8 : 6.6) + (i % 3) * 0.50;
      mbJacaranda.addTreeCluster(
        tx,
        0.18,
        tz,
        1,
        0.0,
        treeH,
        colTrunk,
        i % 2 === 0 ? colJacarandaDeep : colJacarandaBright,
        {
          seed: 1670 + i * 59,
          trunkSegs: 10,
          canopyLatSegs: 9,
          canopyLonSegs: 12,
          groundY: 0.16,
        }
      );

      for (let b = 0; b < 3; b++) {
        const ba = i * 1.15 + (Math.PI * 2 * b) / 3;
        const rad = 1.35 + (b % 2) * 0.25;
        mbJacaranda.addSphere(
          tx + Math.cos(ba) * rad,
          0.18 + treeH * 0.62 + b * 0.18,
          tz + Math.sin(ba) * rad,
          0.95,
          0.62,
          0.92,
          7,
          10,
          b % 2 === 0 ? colJade : colJadeLight,
          { groundY: 0.16 }
        );
      }
    }

    partNodeMap.set("tree_wells_jacaranda", scene.addNode({ name: "tree_wells_jacaranda", mesh: grp.index }));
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

buildCalzadaParaisosC167();
