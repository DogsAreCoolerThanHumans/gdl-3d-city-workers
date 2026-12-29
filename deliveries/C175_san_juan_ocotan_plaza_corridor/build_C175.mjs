#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C175 — San Juan de Ocotan Traditional Portals Corridor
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
const SHARD_ID = "C175";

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

function buildSanJuanOcotanC175() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C175_San_Juan_Ocotan_Portals_Corridor");

  // Warm Zero-Blue OLED PBR Material Library
  const matCobbleRoad = scene.addMaterial("Empedrado_Av_Aviacion_Ocotan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.89,
  });
  const matBanqueta = scene.addMaterial("Banqueta_Cantera_Concreto_016m", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Cantera_Rosa_Portales_Ocotan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matLimeStucco = scene.addMaterial("Estuco_Cal_Teja_Barro_Ocotan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matHerreria = scene.addMaterial("Herreria_Forjada_Colonial_Ocotan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Casona_Calido", {
    baseColorFactor: [0.92, 0.84, 0.72, 0.66],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Laureles_Ocotan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Faroles_Pueblo_OLED_Ambar", {
    baseColorFactor: [1.0, 0.87, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Strict Zero-Blue Linear Palette — San Juan de Ocotan Traditional Jalisco Pueblo Colors
  const colAsphalt = hexToLinear("#2A2725");
  const colCobbleDark = hexToLinear("#5C493F");
  const colCobbleWarm = hexToLinear("#735B4D");
  const colLaneWhite = hexToLinear("#F2ECE0");
  const colTrafficAmber = hexToLinear("#F0A830");
  const colOrange = hexToLinear("#FF6B00");
  const colBanqueta = hexToLinear("#E6D9C6");
  const colCurb = hexToLinear("#F1E8DA");
  const colCanteraRosa = hexToLinear("#D8A282");
  const colCanteraDorado = hexToLinear("#DEC093");
  const colLimeIvory = hexToLinear("#F3E8D6");
  const colOchreJalisco = hexToLinear("#D8914E");
  const colTerraCasona = hexToLinear("#B95435");
  const colTejaBarro = hexToLinear("#A9482C");
  const colMesquiteWood = hexToLinear("#633C23");
  const colIron = hexToLinear("#2E2723");
  const colBrass = hexToLinear("#CA9647");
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
  const colJacarandaDeep = hexToLinear("#AE5080");
  const colJacarandaBright = hexToLinear("#C66690");

  const partNodeMap = new Map();

  // =========================================================================
  // 1. road_cobble_asphalt — Traditional San Juan de Ocotan Cobblestone Plaza Edge
  //    & Av. Aviacion Approach Carriageway (minY = 0.000m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mbRoad = grp.addPrimitive(matCobbleRoad, "ocotan_cobble_aviacion_road");
    const mbMark = grp.addPrimitive(matBanqueta, "ocotan_crosswalks_camellon");
    const mbIron = grp.addPrimitive(matHerreria, "ocotan_colonial_lamps_drains");
    const mbGlow = grp.addPrimitive(matGlow, "ocotan_plaza_lantern_globes");

    // Front (+Z) cobblestone & asphalt boulevard: X in [-28, 28], Z in [14.15, 22.30]
    addHorizontalReliefGrid(mbRoad, -28.0, 28.0, 14.15, 22.30, 118, 26, (x, z, u, v) => {
      const border = (u === 0 || u === 1 || v === 0 || v === 1);
      const crown = Math.sin(Math.PI * clamp((z - 14.15) / 6.5, 0, 1)) * 0.028;
      // Traditional pueblo empedrado along plaza side (z < 17.2) & central crossing, asphalt outer lane
      const isEmpedrado = z < 17.25 || Math.abs(x) < 4.5 || z > 19.8;
      if (isEmpedrado) {
        const wave = Math.sin(x * 14.0 + Math.cos(z * 4.5) * 0.5) * Math.sin(z * 14.0);
        const bump = Math.max(0, wave) * 0.011;
        const checker = ((Math.floor(x * 2.4) + Math.floor(z * 2.4)) & 1) === 0;
        return {
          y: border ? 0.0 : Math.max(0.0, crown + bump),
          color: checker ? colCobbleDark : colCobbleWarm,
          ao: wave < -0.3 ? 0.86 : 0.99,
        };
      }
      return { y: border ? 0.0 : Math.max(0.0, crown), color: colAsphalt, ao: 1.0 };
    }, { groundY: 0.0, aoStrength: 0.18 });

    // Rear (-Z) & East/West side streets
    addHorizontalReliefGrid(mbRoad, -28.0, 28.0, -14.20, -12.15, 64, 8, (x, z, u, v) => ({
      y: (v === 0 || v === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.018,
      color: colAsphalt,
      ao: 0.96,
    }), { groundY: 0.0, aoStrength: 0.18 });

    for (const [xA, xB] of [[-28.0, -26.15], [26.15, 28.0]]) {
      addHorizontalReliefGrid(mbRoad, xA, xB, -12.20, 14.20, 8, 44, (x, z, u) => {
        const bump = Math.max(0, Math.sin(x * 13.0) * Math.sin(z * 13.0)) * 0.008;
        return { y: (u === 0 || u === 1) ? 0.0 : 0.012 + bump, color: colCobbleDark, ao: 0.98 };
      }, { groundY: 0.0, aoStrength: 0.18 });
    }

    // Crosswalk stripes & lane dividers
    for (const cxw of [-24.4, 0.0, 24.4]) {
      for (let k = 0; k < 7; k++) {
        mbMark.addBox(cxw, 0.032, 14.65 + k * 0.78, 2.35, 0.014, 0.40, colLaneWhite, { skipBottom: true, groundY: 0.0 });
      }
    }
    for (let x = -21.0; x <= 21.0; x += 3.5) {
      if (Math.abs(x) < 2.5) continue;
      mbMark.addBox(x, 0.034, 18.55, 1.80, 0.012, 0.15, colTrafficAmber, { skipBottom: true, groundY: 0.0 });
    }

    // 6 Curbside storm-drain grates
    for (const gx of [-18.0, -9.5, -2.5, 2.5, 9.5, 18.0]) {
      mbIron.addBox(gx, 0.014, 14.36, 0.90, 0.022, 0.42, colIron, { skipBottom: true, groundY: 0.0 });
    }

    // Cantera-Curbed San Juan de Ocotan Plaza Edge Camellon (Z in [20.75, 22.20]) + 6 Colonial Faroles
    addHorizontalReliefGrid(mbMark, -25.5, 25.5, 20.75, 22.20, 56, 6, (x, z, u, v) => {
      const edge = Math.min(u * 26, (1 - u) * 26, v * 3.5, (1 - v) * 3.5, 1.0);
      const y = 0.01 + 0.18 * clamp(edge, 0, 1);
      const isCurb = v <= 0.18 || v >= 0.82 || u <= 0.025 || u >= 0.975;
      return { y, color: isCurb ? colCanteraRosa : colJade, ao: 1.0 };
    }, { groundY: 0.0 });

    for (let i = 0; i < 6; i++) {
      const lx = -21.0 + i * 8.4;
      const lz = 21.48;
      mbIron.addLathe(lx, 0.18, lz, [[0.24, 0.0], [0.20, 0.24], [0.14, 0.44], [0.12, 0.72]], 12, colIron, { groundY: 0.18 });
      mbIron.addCylinder(lx, 0.88, lz, 0.10, 0.072, 4.45, 12, colIron, { flutes: 8, rings: 3, groundY: 0.18 });
      for (const sx of [-1, 1]) {
        mbIron.addTube([[lx, 5.05, lz], [lx + sx * 0.55, 5.38, lz], [lx + sx * 0.88, 5.25, lz]], 0.032, 7, colIron, {
          groundY: 5.0,
        });
        mbGlow.addLathe(lx + sx * 0.88, 4.92, lz, [
          [0.05, 0.0], [0.16, 0.14], [0.14, 0.32], [0.03, 0.38],
        ], 8, colWarmWindow, { aoStrength: 0.03, groundY: 4.9 });
      }
    }

    partNodeMap.set("road_cobble_asphalt", scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Continuous 0.160m Banquetas, ADA Ramps, Cocheras & Benches
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbConc = grp.addPrimitive(matBanqueta, "ocotan_banqueta_016m_slabs");
    const mbTactile = grp.addPrimitive(matGlow, "ocotan_tactile_domes");
    const mbIron = grp.addPrimitive(matHerreria, "ocotan_bollards_benches");

    const evalSidewalkY = (x, z, curbDist) => {
      if (curbDist <= 0.0) return 0.0;
      let h = curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160;

      // 3 ADA wheelchair curb-cut ramps: West (-24.4, 13.5), Center Plaza Crossing (-6.2, 13.6), East (+24.4, 13.5)
      for (const [rx, rz] of [[-24.4, 13.5], [-6.2, 13.6], [24.4, 13.5]]) {
        const d = Math.hypot((x - rx) * 0.85, (z - rz) * 0.90);
        if (d < 1.50) {
          h = Math.min(h, 0.160 * clamp((d - 0.34) / 1.16, 0.04, 1.0));
        }
      }

      // 2 Sloped vehicular cocheras on +Z at X = -20.4 and X = +20.4 (Z = 14.2 -> 10.0)
      for (const cxCoch of [-20.4, 20.4]) {
        const dx = Math.abs(x - cxCoch);
        if (z >= 10.0 && dx < 2.25) {
          const acrossZ = clamp((14.2 - z) / 3.4, 0.04, 1.0);
          const wing = dx > 1.55 ? (dx - 1.55) / 0.70 : 0.0;
          h = Math.min(h, 0.160 * clamp(Math.max(acrossZ, wing), 0.04, 1.0));
        }
      }

      const gx = Math.abs(((x % 1.10) + 1.10) % 1.10 - 0.55);
      const gz = Math.abs(((z % 1.10) + 1.10) % 1.10 - 0.55);
      if (h > 0.145 && (gx > 0.515 || gz > 0.515)) h -= 0.004;
      return h;
    };

    addHorizontalReliefGrid(mbConc, -26.2, 26.2, 10.0, 14.2, 118, 16, (x, z) => {
      const curbDist = Math.min(26.2 - Math.abs(x), 14.2 - z);
      const y = evalSidewalkY(x, z, curbDist);
      let col = colBanqueta;
      if (curbDist < 0.24) col = colCurb;
      else if (Math.abs(x) < 1.50) col = colCanteraRosa;
      else if (z < 11.65 && Math.abs(x) < 15.2) col = colTejaBarro; // Under-portal Saltillo quarry tile walk!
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

    // 3D Yellow tactile dome mats + wrought-iron bollards
    for (const [rx, rz] of [[-24.4, 13.75], [-6.2, 13.80], [24.4, 13.75]]) {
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
        mbIron.addCylinder(rx + bOff, 0.15, rz - 0.35, 0.095, 0.08, 0.82, 12, colIron, { flutes: 6, groundY: 0.15 });
        mbTactile.addRing(rx + bOff, 0.78, rz - 0.35, 0.078, 0.092, 0.055, 10, colWarmWindow, { aoStrength: 0.04 });
      }
    }

    // 4 Wrought-iron colonial plaza benches along Z = 13.10 (clear of X=0 portal!)
    for (const bx of [-13.6, -8.2, 8.2, 13.6]) {
      const bz = 13.10;
      for (let s = 0; s < 4; s++) {
        mbIron.addBox(bx, 0.58, bz - 0.16 + s * 0.11, 1.66, 0.036, 0.085, colMesquiteWood, { groundY: 0.16 });
        mbIron.addBox(bx, 0.74 + s * 0.10, bz - 0.22, 1.66, 0.075, 0.035, colMesquiteWood, { groundY: 0.16 });
      }
      for (const lx of [-0.68, 0.68]) {
        mbIron.addTube([
          [bx + lx, 0.16, bz + 0.16],
          [bx + lx, 0.58, bz + 0.14],
          [bx + lx, 0.58, bz - 0.20],
          [bx + lx, 1.06, bz - 0.24],
        ], 0.026, 7, colIron, { groundY: 0.16 });
      }
    }

    partNodeMap.set("banqueta_016m_curbs", scene.addNode({ name: "banqueta_016m_curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main — Exact (localX: 0.0, localZ: 10.0, widthM: 2.6, heightM: 3.2, hollowDepthM: 5.0)
  //    Carved Cantera Rosa Colonial Zaguán Portal — 100% OPEN X in [-1.30, +1.30], Y in [0.16, 3.36]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbCantera = grp.addPrimitive(matCantera, "ocotan_portal_cantera_rosa");
    const mbIronWood = grp.addPrimitive(matHerreria, "ocotan_portal_iron_and_wood");
    const mbGlass = grp.addPrimitive(matGlass, "ocotan_portal_open_zaguan_panes");
    const mbGlow = grp.addPrimitive(matGlow, "ocotan_portal_colonial_lanterns");

    const ex = 0.0;
    const ez = 10.0;

    mbCantera.addBox(ex, 0.163, ez, 2.78, 0.008, 0.68, colCanteraRosa, { skipBottom: true, groundY: 0.16 });
    mbIronWood.addBox(ex, 0.168, ez + 0.20, 2.58, 0.006, 0.08, colBrass, { skipBottom: true, groundY: 0.16 });

    // Flanking fluted colonial cantera rosa columns OUTSIDE [-1.30, +1.30] (at X = +-1.68)
    for (const sx of [-1, 1]) {
      const px = sx * 1.68;
      mbCantera.addLathe(px, 0.16, ez + 0.24, [
        [0.36, 0.00], [0.36, 0.24], [0.29, 0.32], [0.25, 0.46], [0.22, 0.52],
      ], 16, colCanteraRosa, { groundY: 0.16 });
      mbCantera.addCylinder(px, 0.68, ez + 0.24, 0.22, 0.195, 2.48, 16, colCanteraDorado, {
        flutes: 14,
        fluteDepth: 0.09,
        rings: 4,
        entasis: 0.012,
        groundY: 0.16,
      });
      mbCantera.addLathe(px, 3.16, ez + 0.24, [
        [0.195, 0.00], [0.25, 0.10], [0.31, 0.22], [0.35, 0.32],
      ], 16, colCanteraRosa, { groundY: 3.1 });
      mbCantera.addBox(sx * 1.38, 1.82, ez - 0.16, 0.14, 3.32, 0.78, colLimeIvory, { groundY: 0.16 });

      // Flanking carriage sconces on outer columns (X = +-1.68, Y = 2.55)
      mbIronWood.addTube([[px, 2.45, ez + 0.46], [px, 2.62, ez + 0.72]], 0.022, 6, colIron, { groundY: 2.4 });
      mbGlow.addLathe(px, 2.34, ez + 0.72, [
        [0.04, 0.0], [0.13, 0.12], [0.11, 0.26], [0.03, 0.32],
      ], 8, colWarmWindow, { aoStrength: 0.03, groundY: 2.3 });
    }

    // Carved Colonial Entablature, Pitched Teja Portal Hood & Crest Niche strictly ABOVE Y = 3.46m!
    mbCantera.addBox(ex, 3.66, ez + 0.08, 4.08, 0.40, 0.88, colCanteraRosa, { groundY: 3.4 });
    mbCantera.addCorniceProfile(ex, 3.84, ez + 0.48, 4.30, 0.38, null, colCanteraDorado, { height: 0.34, groundY: 3.5 });
    mbCantera.addPitchedTileRoof(ex, 4.18, ez + 0.82, 4.20, 0.54, 1.50, colTejaBarro, {
      ridgeAlong: "x",
      singleSlope: true,
      yaw: Math.PI * 0.5,
      overhang: 0.18,
      tilePitch: 0.34,
      groundY: 4.0,
    });

    // Inward-swung 90-degree OPEN carved mesquite-and-glass zaguán doors tucked at X = +-1.29 (Z = 9.92 -> 8.72)
    for (const sx of [-1, 1]) {
      const dx = sx * 1.29;
      mbIronWood.addBox(dx, 0.88, ez - 0.60, 0.055, 1.40, 1.16, colMesquiteWood, { groundY: 0.16 });
      mbGlass.addBox(dx, 2.42, ez - 0.60, 0.035, 1.66, 1.12, colGlassTint, { groundY: 1.5 });
      mbIronWood.addBox(dx, 3.24, ez - 0.60, 0.055, 0.12, 1.16, colMesquiteWood, { groundY: 3.0 });
      mbIronWood.addTube([[dx - sx * 0.035, 1.15, ez - 1.02], [dx - sx * 0.035, 1.95, ez - 1.02]], 0.016, 7, colBrass, {
        groundY: 1.0,
      });
    }

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row — 5 Traditional San Juan de Ocotan Vaulted Portales
  //    & Two/Three-Story Casonas at Z = +10.00m + 5.6m-Deep Furnished Patio Zaguán Foyer!
  // =========================================================================
  const rowBuildings = [
    { name: "B1_Portales_Poniente", x0: -24.5, x1: -15.0, z0: -10.5, z1: 10.0, topY: 10.8, wallCol: colTerraCasona, trimCol: colCanteraRosa, whiteRoof: false },
    { name: "B2_Casona_Ocre_Arcos", x0: -15.0, x1: -5.5, z0: -10.5, z1: 10.0, topY: 13.6, wallCol: colOchreJalisco, trimCol: colCanteraDorado, whiteRoof: false },
    { name: "B3_Palacio_Portal_Central", x0: -5.5, x1: 5.5, z0: -10.5, z1: 10.0, topY: 15.0, wallCol: colLimeIvory, trimCol: colCanteraRosa, whiteRoof: true },
    { name: "B4_Portal_Artesanias_Maiz", x0: 5.5, x1: 15.0, z0: -10.5, z1: 10.0, topY: 12.2, wallCol: colCanteraDorado, trimCol: colCanteraRosa, whiteRoof: false },
    { name: "B5_Esquina_Aviacion_Oriente", x0: 15.0, x1: 24.5, z0: -10.5, z1: 10.0, topY: 14.0, wallCol: colTerraCasona, trimCol: colLimeIvory, whiteRoof: true },
  ];

  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbFront = grp.addPrimitive(matCantera, "ocotan_front_facades_relief");
    const mbRearPortales = grp.addPrimitive(matLimeStucco, "ocotan_portales_eaves_rear");
    const mbFoyer = grp.addPrimitive(matCantera, "ocotan_hollow_patio_foyer_56m");
    const mbIron = grp.addPrimitive(matHerreria, "ocotan_wrought_iron_balconies");
    const mbGlass = grp.addPrimitive(matGlass, "ocotan_casona_windows");
    const mbGlow = grp.addPrimitive(matGlow, "ocotan_arcade_lanterns");

    const makePuebloFacadeEval = (baseCol, trimCol, bayPitch = 2.45, floorPitch = 3.15) => (s, y) => {
      const localBay = ((s % bayPitch) + bayPitch) % bayPitch;
      const bayFrac = localBay / bayPitch;
      const localFl = (y - 4.00) % floorPitch;
      const flFrac = localFl / floorPitch;

      const isPilaster = bayFrac < 0.13 || bayFrac > 0.87;
      const isBand = flFrac < 0.12 || flFrac > 0.88;
      const isSill = flFrac >= 0.12 && flFrac < 0.19;
      const dx = (bayFrac - 0.50) / 0.29;
      const archTop = 0.72 + 0.09 * Math.sqrt(Math.max(0, 1.0 - dx * dx));
      const isWindow = !isPilaster && Math.abs(dx) <= 1.0 && flFrac >= 0.19 && flFrac <= archTop;

      if (isWindow) {
        const mulS = Math.abs(bayFrac - 0.50) < 0.028;
        const mulY = Math.abs(flFrac - 0.48) < 0.026;
        if (mulS || mulY) return { relief: -0.08, color: colMesquiteWood, ao: 0.86 };
        const glow = 0.78 + 0.22 * Math.sin(s * 0.8 + y * 1.1);
        return { relief: -0.18, color: mixRgba(colGlassTint, colWarmWindow, glow > 0.80 ? 0.68 : 0.26), ao: 0.96 };
      }
      if (isSill) return { relief: 0.11, color: trimCol, ao: 1.02 };
      if (isBand) return { relief: 0.08, color: trimCol, ao: 1.0 };
      if (isPilaster) {
        return { relief: 0.07 + Math.sin(bayFrac * Math.PI * 14.0) * 0.016, color: trimCol, ao: 0.98 };
      }
      const course = Math.abs(((y % 0.44) + 0.44) % 0.44 - 0.22) > 0.18 ? -0.014 : 0.0;
      return { relief: 0.02 + course, color: baseCol, ao: 0.97 };
    };

    // ----- A) FURNISHED HOLLOW COLONIAL PATIO-ZAGUAN FOYER BEHIND (0.0, 10.0) -----
    // Footprint: X in [-4.2, +4.2], Z in [+4.4, +10.0] (5.6m deep >= 5.0m!), Y in [0.16, 3.92]
    addHorizontalReliefGrid(mbFoyer, -4.2, 4.2, 4.4, 10.0, 22, 16, (x, z) => {
      const tx = Math.abs(((x % 0.62) + 0.62) % 0.62 - 0.31);
      const tz = Math.abs(((z % 0.62) + 0.62) % 0.62 - 0.31);
      const groove = (tx > 0.275 || tz > 0.275) ? -0.003 : 0.0;
      const checker = ((Math.floor(x / 0.62) + Math.floor(z / 0.62)) & 1) === 0;
      return { y: 0.162 + groove, color: checker ? colTejaBarro : colCanteraDorado, ao: 0.95 };
    }, { groundY: 0.16 });

    addHorizontalReliefGrid(mbFoyer, -4.2, 4.2, 4.4, 10.0, 16, 12, (x, z) => {
      const viga = Math.abs(((z % 0.92) + 0.92) % 0.92 - 0.46) < 0.09;
      return { y: viga ? 3.82 : 3.92, color: viga ? colMesquiteWood : colLimeIvory, ao: 0.92 };
    }, { flipDown: true, groundY: 3.6 });

    addVerticalFacadeRelief(mbFoyer, "+Z", 4.42, -4.2, 4.2, 0.16, 3.90, 26, 10, (x, y) => {
      const archNiche = Math.abs(x) < 1.35 && y > 1.1 && y < 3.1;
      return {
        relief: archNiche ? 0.05 : 0.02,
        color: archNiche ? colCanteraRosa : (y < 1.2 ? colTerraCasona : colLimeIvory),
        ao: 0.90,
      };
    }, { groundY: 0.16 });
    addVerticalFacadeRelief(mbFoyer, "+X", -4.18, 4.4, 9.95, 0.16, 3.90, 16, 8, (z, y) => ({
      relief: 0.02,
      color: y < 1.2 ? colTerraCasona : colLimeIvory,
      ao: 0.88,
    }), { groundY: 0.16 });
    addVerticalFacadeRelief(mbFoyer, "-X", 4.18, 4.4, 9.95, 0.16, 3.90, 16, 8, (z, y) => ({
      relief: 0.02,
      color: y < 1.2 ? colTerraCasona : colLimeIvory,
      ao: 0.88,
    }), { groundY: 0.16 });

    // Artisan reception counter & pottery jars (X = -2.85) + Equipal leather armchairs & table (X = +2.85)
    mbFoyer.addBox(-2.85, 0.68, 6.60, 0.88, 1.04, 2.35, colMesquiteWood, { groundY: 0.16 });
    mbFoyer.addBox(-2.85, 1.23, 6.60, 1.00, 0.06, 2.46, colCanteraRosa, { groundY: 1.0 });
    for (let j = 0; j < 3; j++) {
      mbRearPortales.addLathe(-2.85, 1.26, 5.8 + j * 0.75, [
        [0.10, 0.0], [0.16, 0.12], [0.13, 0.28], [0.07, 0.34],
      ], 10, colTerraCasona, { groundY: 1.2 });
    }
    for (const ezChair of [6.1, 7.9]) {
      mbRearPortales.addCylinder(3.15, 0.16, ezChair, 0.32, 0.34, 0.44, 14, colOchreJalisco, { groundY: 0.16 });
      mbRearPortales.addRing(3.15, 0.60, ezChair, 0.28, 0.36, 0.34, 14, colTerraCasona, { groundY: 0.5 });
    }
    mbFoyer.addCylinder(2.50, 0.16, 7.00, 0.18, 0.14, 0.42, 12, colMesquiteWood, { groundY: 0.16 });
    mbFoyer.addCylinder(2.50, 0.58, 7.00, 0.48, 0.48, 0.05, 16, colCanteraRosa, { groundY: 0.5 });

    // Flush backlit colonial tile retablo on rear wall (Z = 4.47) + high-clearance wrought-iron chandeliers (bottom > 3.50m!)
    mbIron.addBox(0.0, 2.10, 4.45, 1.54, 1.28, 0.04, colIron, { groundY: 1.5 });
    mbGlow.addBox(0.0, 2.10, 4.47, 1.40, 1.14, 0.04, colWarmWindow, { aoStrength: 0.04, groundY: 1.5 });
    for (const px of [-2.6, 0.0, 2.6]) {
      for (const pz of [5.8, 8.2]) {
        mbIron.addCylinder(px, 3.56, pz, 0.02, 0.02, 0.34, 8, colIron, { groundY: 3.5 });
        mbIron.addRing(px, 3.54, pz, 0.28, 0.33, 0.05, 16, colIron, { groundY: 3.5 });
        mbGlow.addSphere(px, 3.56, pz, 0.12, 0.10, 0.12, 8, 12, colWarmWindow, { aoStrength: 0.03 });
      }
    }

    // ----- B) +Z GROUND-FLOOR FACADE AT Z = +10.00m + VAULTED CANTERA COLONNADE PORTALES (Z = 11.45m)! -----
    // Split cleanly around [-1.42, +1.42] so entrance_main (0.0, 10.0) has ZERO blocking polygons!
    const buildGroundZ10 = (xA, xB, wallCol, trimCol, cocheraX = null) => {
      const cols = Math.max(10, Math.round((xB - xA) * 3.6));
      addVerticalFacadeRelief(mbFront, "+Z", 10.0, xA, xB, 0.16, 4.00, cols, 12, (x, y) => {
        if (cocheraX !== null && Math.abs(x - cocheraX) < 1.75 && y < 2.95) {
          const plank = Math.sin(x * 36.0) * 0.025;
          return { relief: -0.36 + plank, color: colMesquiteWood, ao: 0.78 };
        }
        const edgePier = (x - xA < 0.50) || (xB - x < 0.50);
        const midPier = Math.abs(((x - xA) % 3.10) - 1.55) > 1.26;
        const plinth = y < 0.68;
        const frieze = y > 3.40;
        if (edgePier || midPier || plinth || frieze) {
          const groove = Math.abs(((y % 0.40) + 0.40) % 0.40 - 0.20) > 0.17 ? -0.015 : 0.03;
          return { relief: plinth ? 0.06 : groove, color: (plinth || frieze) ? trimCol : wallCol, ao: 0.98 };
        }
        const mullion = Math.abs(((x - xA) % 1.55) - 0.775) < 0.045 || Math.abs(y - 2.55) < 0.045;
        if (mullion) return { relief: -0.06, color: colMesquiteWood, ao: 0.88 };
        return { relief: -0.16, color: mixRgba(colGlassTint, colWarmWindow, 0.48), ao: 0.95 };
      }, { groundY: 0.16 });
    };

    buildGroundZ10(-24.50, -15.00, colTerraCasona, colCanteraRosa, -20.4);
    buildGroundZ10(-15.00, -5.50, colOchreJalisco, colCanteraDorado, null);
    buildGroundZ10(-5.50, -1.42, colLimeIvory, colCanteraRosa, null);
    addVerticalFacadeRelief(mbFront, "+Z", 10.0, -1.42, 1.42, 3.46, 4.00, 10, 3, () => ({
      relief: 0.03,
      color: colCanteraRosa,
      ao: 0.98,
    }), { groundY: 3.4 });
    buildGroundZ10(1.42, 5.50, colLimeIvory, colCanteraRosa, null);
    buildGroundZ10(5.50, 15.00, colCanteraDorado, colCanteraRosa, null);
    buildGroundZ10(15.00, 24.50, colTerraCasona, colLimeIvory, 20.4);

    // Traditional San Juan de Ocotan Projecting Cantera Colonnade Portales flanking the Central Gateway!
    // Left Portales Arcade: X in [-14.8, -3.2], Z = +11.35m; Right Portales Arcade: X in [+3.2, +14.8], Z = +11.35m
    // Completely clear of X in [-3.1, +3.1] central gateway!
    for (const sx of [-1, 1]) {
      const cxArc = sx * 9.0;
      mbRearPortales.addArcadeRow(cxArc, 0.16, 11.35, 4, 2.85, 3.76, 0.44, 0.52, colCanteraRosa, {
        segs: 12,
        groundY: 0.16,
      });
      // Covered portal loggia ceiling slab + pitched terracotta barrel-tile roof brow over the portales!
      mbRearPortales.addBox(cxArc, 3.92, 10.70, 11.55, 0.18, 1.45, colCanteraDorado, { groundY: 3.8 });
      mbRearPortales.addPitchedTileRoof(cxArc, 4.00, 10.82, 11.6, 0.56, 1.60, colTejaBarro, {
        ridgeAlong: "x",
        singleSlope: true,
        yaw: Math.PI * 0.5,
        overhang: 0.18,
        tilePitch: 0.36,
        groundY: 3.9,
      });
      // Hanging colonial lanterns under each portal bay
      for (let b = 0; b < 4; b++) {
        const lx = cxArc - 4.275 + b * 2.85;
        mbGlow.addSphere(lx, 3.46, 10.70, 0.08, 0.11, 0.08, 7, 10, colWarmWindow, { aoStrength: 0.03 });
      }
    }

    for (const [gx0, gx1] of [[-14.2, -6.3], [-4.8, -2.0], [2.0, 4.8], [6.3, 14.2]]) {
      mbGlass.addBox((gx0 + gx1) * 0.5, 2.02, 9.93, gx1 - gx0, 2.48, 0.03, colGlassTint, { groundY: 0.7 });
    }

    // ----- C) UPPER STORIES ON +Z, -Z, -X, +X + PITCHED CLAY-TILE PARAPET EAVES -----
    for (const b of rowBuildings) {
      const spanX = b.x1 - b.x0;
      const cols = Math.round(spanX * 4.5);
      const rowsFront = Math.round((b.topY - 4.0) * 4.0);
      const rowsRear = Math.round((b.topY - 0.16) * 3.8);

      addVerticalFacadeRelief(mbFront, "+Z", 10.0, b.x0, b.x1, 4.0, b.topY, cols, rowsFront, makePuebloFacadeEval(b.wallCol, b.trimCol, 2.38, 3.10), { groundY: 0.16 });
      addVerticalFacadeRelief(mbRearPortales, "-Z", -10.5, b.x0, b.x1, 0.16, b.topY, cols, rowsRear, makePuebloFacadeEval(b.wallCol, b.trimCol, 2.45, 3.10), { groundY: 0.16 });
      mbRearPortales.addCorniceProfile((b.x0 + b.x1) * 0.5, b.topY - 0.38, -0.25, spanX, 0.34, null, b.trimCol, {
        wrapRect: [spanX, 20.5],
        height: 0.38,
        groundY: b.topY - 1.0,
      });

      // Traditional clay-tile pitched parapet eave along +Z street crown on B1, B2, B4
      if (!b.whiteRoof) {
        mbRearPortales.addPitchedTileRoof((b.x0 + b.x1) * 0.5, b.topY, 9.25, spanX - 0.3, 0.68, 1.65, colTejaBarro, {
          ridgeAlong: "x",
          overhang: 0.30,
          tilePitch: 0.42,
          groundY: b.topY,
        });
      }
    }

    addVerticalFacadeRelief(mbRearPortales, "-X", -24.5, -10.5, 10.0, 0.16, 10.8, 62, 40, makePuebloFacadeEval(colTerraCasona, colCanteraRosa, 2.55, 3.05), { groundY: 0.16 });
    addVerticalFacadeRelief(mbRearPortales, "+X", 24.5, -10.5, 10.0, 0.16, 14.0, 62, 48, makePuebloFacadeEval(colTerraCasona, colLimeIvory, 2.55, 3.10), { groundY: 0.16 });

    // Step-up party walls
    mbRearPortales.addBox(-15.0, 12.2, -0.25, 0.36, 2.85, 20.4, colOchreJalisco, { groundY: 10.7 });
    mbRearPortales.addBox(-5.5, 14.3, -0.25, 0.36, 1.45, 20.4, colLimeIvory, { groundY: 13.5 });
    mbRearPortales.addBox(5.5, 13.6, -0.25, 0.36, 2.85, 20.4, colLimeIvory, { groundY: 12.1 });
    mbRearPortales.addBox(15.0, 13.1, -0.25, 0.36, 1.85, 20.4, colTerraCasona, { groundY: 12.1 });

    // 22 Wrought-Iron Colonial Balconies
    const addColonialBalcony = (bx, by, bz, side, widthSpan) => {
      const depth = 0.88;
      const isZ = side === "+Z" || side === "-Z";
      const dir = (side === "+Z" || side === "+X") ? 1 : -1;
      const cx = isZ ? bx : bx + dir * (depth * 0.5);
      const cz = isZ ? bz + dir * (depth * 0.5) : bz;

      mbRearPortales.addBox(cx, by, cz, isZ ? widthSpan : depth, 0.16, isZ ? depth : widthSpan, colCanteraRosa, { groundY: by - 0.5 });
      for (const bOff of [-widthSpan * 0.36, widthSpan * 0.36]) {
        const kx = isZ ? bx + bOff : bx + dir * 0.32;
        const kz = isZ ? bz + dir * 0.32 : bz + bOff;
        mbRearPortales.addBox(kx, by - 0.20, kz, isZ ? 0.18 : 0.60, 0.26, isZ ? 0.60 : 0.18, colCanteraDorado, { groundY: by - 0.5 });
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
      mbIron.addTube(railPts, 0.025, 6, colIron, { groundY: by });

      const nBars = Math.max(5, Math.round(widthSpan / 0.24));
      for (let i = 0; i <= nBars; i++) {
        const t = -0.46 + (0.92 * i) / nBars;
        const px = isZ ? bx + widthSpan * t : bx + dir * rOut;
        const pz = isZ ? bz + dir * rOut : bz + widthSpan * t;
        mbIron.addCylinder(px, by + 0.08, pz, 0.013, 0.013, 0.90, 5, colIron, {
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
      addColonialBalcony(bx, 7.1, 10.0, "+Z", bx === 0.0 ? 3.40 : 2.35);
    }
    for (const bx of [-10.2, 0.0, 19.8]) {
      addColonialBalcony(bx, 10.2, 10.0, "+Z", bx === 0.0 ? 3.40 : 2.35);
    }
    for (const bx of [-19.5, -10.0, 0.0, 10.0, 19.5]) {
      addColonialBalcony(bx, 7.1, -10.5, "-Z", 2.35);
    }
    for (const bz of [-4.5, 4.5]) {
      addColonialBalcony(-24.5, 7.1, bz, "-X", 2.30);
      addColonialBalcony(24.5, 7.1, bz, "+X", 2.30);
    }

    partNodeMap.set("facade_buildings_row", scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops — Waterproof Membranes, Parapets, Tinacos, Solar, HVAC & Domos
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbDeck = grp.addPrimitive(matLimeStucco, "ocotan_azotea_membranes");
    const mbParapet = grp.addPrimitive(matCantera, "ocotan_parapets_bulkheads");
    const mbEquip = grp.addPrimitive(matHerreria, "ocotan_tinacos_solar_hvac");
    const mbDome = grp.addPrimitive(matGlass, "ocotan_skylights");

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

      const pH = 0.96;
      const pT = 0.30;
      mbParapet.addBox(cx, yR + pH * 0.5, b.z0 + pT * 0.5, wx, pH, pT, b.wallCol, { groundY: yR });
      if (b.whiteRoof) {
        mbParapet.addBox(cx, yR + pH * 0.5, b.z1 - pT * 0.5, wx, pH, pT, b.wallCol, { groundY: yR });
      }
      mbParapet.addBox(b.x0 + pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, b.wallCol, { groundY: yR });
      mbParapet.addBox(b.x1 - pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, b.wallCol, { groundY: yR });

      mbParapet.addBox(cx - 1.5, yR + 1.18, -5.2, 2.6, 2.36, 2.4, colLimeIvory, { groundY: yR });
      mbDeck.addBox(cx + 1.8, yR + 0.32, -5.4, 1.40, 0.64, 1.40, colTejaBarro, { groundY: yR });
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
        mbEquip.addTube([[tx, yR + 0.80, sz - 0.4], [tx, yR + 0.20, sz + 0.78]], 0.026, 6, colIron, { groundY: yR });
      }

      mbDome.addLathe(cx, yR + 0.18, 4.8, [[1.15, 0.0], [0.68, 0.34], [0.0, 0.54]], 4, colWarmWindow, {
        phase: Math.PI / 4,
        groundY: yR,
      });
    }

    partNodeMap.set("azotea_rooftops", scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 6. tree_wells_jacaranda — Off-Asphalt Cantera Tree Wells & San Juan Jacarandas!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbWell = grp.addPrimitive(matCantera, "ocotan_cantera_tree_wells");
    const mbGrate = grp.addPrimitive(matHerreria, "ocotan_tree_grates");
    const mbJacaranda = grp.addPrimitive(matBotanical, "ocotan_jacaranda_canopies");

    const treeSpots = [
      [-16.2, 13.05],
      [-11.2, 13.05],
      [-4.2, 13.05],
      [4.2, 13.05],
      [11.2, 13.05],
      [16.2, 13.05],
      [-25.35, 3.50],
      [25.35, 3.50],
    ];

    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz] = treeSpots[i];
      const rWell = i < 6 ? 0.80 : 0.66;

      mbWell.addLathe(tx, 0.158, tz, [
        [rWell * 0.62, 0.02],
        [rWell * 0.88, 0.02],
        [rWell, 0.10],
        [rWell, 0.24],
        [rWell * 0.86, 0.26],
        [rWell * 0.72, 0.24],
        [rWell * 0.72, 0.06],
      ], 16, colCanteraRosa, { groundY: 0.16 });

      mbGrate.addRing(tx, 0.18, tz, 0.26, rWell * 0.71, 0.025, 14, colIron, { groundY: 0.16 });

      const treeH = (i < 6 ? 7.6 : 6.5) + (i % 3) * 0.50;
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
          seed: 1750 + i * 61,
          trunkSegs: 10,
          canopyLatSegs: 9,
          canopyLonSegs: 12,
          groundY: 0.16,
        }
      );

      for (let b = 0; b < 3; b++) {
        const ba = i * 1.1 + (Math.PI * 2 * b) / 3;
        const rad = 1.32 + (b % 2) * 0.24;
        mbJacaranda.addSphere(
          tx + Math.cos(ba) * rad,
          0.18 + treeH * 0.62 + b * 0.18,
          tz + Math.sin(ba) * rad,
          0.92,
          0.60,
          0.90,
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

buildSanJuanOcotanC175();
