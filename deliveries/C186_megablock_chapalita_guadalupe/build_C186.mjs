#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C186 — Megablock Chapalita — Av. Guadalupe & Glorieta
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
const SHARD_ID = "C186";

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

function buildMegablockChapalitaC186() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C186_Megablock_Chapalita_Guadalupe");

  // Warm Zero-Blue OLED PBR Material Library
  const matAsphalt = scene.addMaterial("Asfalto_Adoquin_Guadalupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.89,
  });
  const matBanqueta = scene.addMaterial("Banqueta_Chapalita_016m", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.83,
  });
  const matCantera = scene.addMaterial("Cantera_Ocre_Escuela_Tapatia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.75,
  });
  const matTerracotta = scene.addMaterial("Barro_Teja_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
  });
  const matIron = scene.addMaterial("Herreria_Forjada_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Galeria_Calido", {
    baseColorFactor: [0.92, 0.84, 0.72, 0.66],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Tabachin_Primavera_Jardin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Faroles_Coloniales_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Strict Zero-Blue Linear Palette — Colonia Chapalita "Ciudad Jardin" Warm Tones
  const colAsphalt = hexToLinear("#2B2826");
  const colCobbleBand = hexToLinear("#634E43");
  const colLaneWhite = hexToLinear("#F3ECE0");
  const colTrafficAmber = hexToLinear("#F0A830");
  const colOrange = hexToLinear("#FF6B00");
  const colBanqueta = hexToLinear("#E7DAC7");
  const colCurb = hexToLinear("#F1E8DA");
  const colOchreTapatio = hexToLinear("#D8914E");
  const colCreamStucco = hexToLinear("#F2E6D4");
  const colCanteraDorado = hexToLinear("#DEC094");
  const colCanteraRosa = hexToLinear("#D8A282");
  const colTejaRed = hexToLinear("#B65334");
  const colTerraDeep = hexToLinear("#8F3E25");
  const colParota = hexToLinear("#5D3922");
  const colWroughtIron = hexToLinear("#2E2723");
  const colBrass = hexToLinear("#C99646");
  const colSilverWarm = hexToLinear("#D5CEC4");
  const colGlassTint = hexToLinear("#5C4B3B");
  const colWarmWindow = hexToLinear("#FFB74D");
  const colAzoteaWhite = hexToLinear("#EFECE4");
  const colAzoteaRed = hexToLinear("#AD4C31");
  const colTinacoBlack = hexToLinear("#211F1D");
  const colTinacoSand = hexToLinear("#D7C29E");
  const colTrunk = hexToLinear("#4D3525");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#48825B");
  const colTabachinFlame = hexToLinear("#E05328"); // Iconic Chapalita red-orange Tabachin blossoms!
  const colPrimaveraGold = hexToLinear("#E8A32C");
  const colAgave = hexToLinear("#3F7356");

  const partNodeMap = new Map();

  // =========================================================================
  // 1. street_asphalt_markings — Av. Guadalupe & Glorieta Chapalita Approach (Y = 0.000m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_asphalt_markings");
    const mbAsp = grp.addPrimitive(matAsphalt, "guadalupe_asphalt_cobble");
    const mbMark = grp.addPrimitive(matBanqueta, "guadalupe_crosswalks_camellon");
    const mbIron = grp.addPrimitive(matIron, "guadalupe_lanterns_easels");
    const mbBot = grp.addPrimitive(matBotanical, "guadalupe_camellon_tabachines");
    const mbGlow = grp.addPrimitive(matGlow, "guadalupe_lantern_globes");

    // Front (+Z) Av. Guadalupe carriageway with Chapalita Glorieta porphyry cobble apron bands (minY = 0.0000m)
    addHorizontalReliefGrid(mbAsp, -25.0, 25.0, 15.55, 24.20, 96, 26, (x, z, u, v) => {
      const border = (u === 0 || u === 1 || v === 0 || v === 1);
      const crown = Math.sin(Math.PI * clamp((z - 15.55) / 6.5, 0, 1)) * 0.030;
      const isCobble = (z < 16.45) || (Math.abs(x + 6.0) < 1.6) || (Math.abs(x - 8.0) < 1.5);
      const cobbleBump = isCobble ? Math.max(0, Math.sin(x * 13.0) * Math.sin(z * 13.0)) * 0.007 : 0.0;
      const y = border ? 0.0 : Math.max(0.0, crown + cobbleBump);
      return { y, color: isCobble ? colCobbleBand : colAsphalt, ao: 1.0 };
    }, { groundY: 0.0, aoStrength: 0.18 });

    // Rear (-Z) garden street & West/East side streets
    addHorizontalReliefGrid(mbAsp, -25.0, 25.0, -20.80, -15.15, 72, 16, (x, z, u, v) => {
      const y = (v === 0 || v === 1 || u === 0 || u === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.022;
      return { y, color: colAsphalt, ao: 0.98 };
    }, { groundY: 0.0, aoStrength: 0.18 });

    for (const [xA, xB] of [[-25.0, -20.55], [20.55, 25.0]]) {
      addHorizontalReliefGrid(mbAsp, xA, xB, -15.20, 15.60, 10, 44, (x, z, u, v) => {
        const y = (u === 0 || u === 1) ? 0.0 : Math.sin(Math.PI * u) * 0.020;
        return { y, color: colAsphalt, ao: 0.98 };
      }, { groundY: 0.0, aoStrength: 0.18 });
    }

    // Crosswalks at all 4 street corners + dashed Av. Guadalupe lane markings
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        mbMark.addBox(sx * 20.3, 0.028, 16.1 + k * 0.78, 2.5, 0.014, 0.42, colLaneWhite, { skipBottom: true, groundY: 0.0 });
      }
      for (let k = 0; k < 6; k++) {
        const xs = sx * (21.1 + k * 0.58);
        mbMark.addBox(xs, 0.024, 14.1, 0.34, 0.014, 2.2, colLaneWhite, { skipBottom: true, groundY: 0.0 });
        mbMark.addBox(xs, 0.024, -13.7, 0.34, 0.014, 2.1, colLaneWhite, { skipBottom: true, groundY: 0.0 });
      }
    }
    for (let x = -16.5; x <= 16.5; x += 3.3) {
      mbMark.addBox(x, 0.034, 18.85, 1.75, 0.012, 0.15, colTrafficAmber, { skipBottom: true, groundY: 0.0 });
      mbMark.addBox(x, 0.026, -18.0, 1.65, 0.012, 0.14, colLaneWhite, { skipBottom: true, groundY: 0.0 });
    }

    // 8 Curbside storm-drain inlets
    for (const gx of [-15.0, -2.5, 3.5, 15.0]) {
      mbIron.addBox(gx, 0.014, 15.74, 0.92, 0.022, 0.44, colWroughtIron, { skipBottom: true, groundY: 0.0 });
      mbIron.addBox(gx, 0.014, -15.34, 0.92, 0.022, 0.44, colWroughtIron, { skipBottom: true, groundY: 0.0 });
    }

    // Iconic Av. Guadalupe / Glorieta Chapalita Art-Walk Garden Camellon (Z in [22.15, 24.05], X in [-21.5, 21.5])
    addHorizontalReliefGrid(mbMark, -21.5, 21.5, 22.15, 24.05, 52, 8, (x, z, u, v) => {
      const edge = Math.min(u * 25, (1 - u) * 25, v * 3.5, (1 - v) * 3.5, 1.0);
      const y = 0.01 + 0.17 * clamp(edge, 0, 1);
      const isWalk = Math.abs(v - 0.5) < 0.22;
      const isCurb = v <= 0.15 || v >= 0.85 || u <= 0.025 || u >= 0.975;
      return { y, color: isCurb ? colCanteraRosa : (isWalk ? colCanteraDorado : colJade), ao: 1.0 };
    }, { groundY: 0.0 });

    // Chapalita Sunday Art-Walk Painter Easels + Colonial Wrought-Iron Double Lantern Posts + Flame Tabachin Trees!
    for (let i = 0; i < 5; i++) {
      const lx = -16.0 + i * 8.0;
      const lz = 23.10;
      mbIron.addLathe(lx, 0.17, lz, [[0.24, 0.0], [0.20, 0.24], [0.14, 0.42], [0.12, 0.72]], 12, colWroughtIron, { groundY: 0.17 });
      mbIron.addCylinder(lx, 0.88, lz, 0.10, 0.075, 4.40, 12, colWroughtIron, { flutes: 8, rings: 2, groundY: 0.17 });
      for (const sx of [-1, 1]) {
        mbIron.addTube([
          [lx, 4.85, lz],
          [lx + sx * 0.45, 5.22, lz],
          [lx + sx * 0.82, 5.10, lz],
        ], 0.032, 7, colWroughtIron, { groundY: 4.8 });
        mbGlow.addLathe(lx + sx * 0.82, 4.78, lz, [
          [0.05, 0.0], [0.16, 0.14], [0.14, 0.32], [0.03, 0.38],
        ], 8, colWarmWindow, { aoStrength: 0.03, groundY: 4.7 });
      }
      if (i < 4) {
        // Art easel displaying warm Tapatio canvas painting on the Chapalita camellon!
        const ex = lx + 2.2;
        mbIron.addTube([[ex - 0.28, 0.18, lz - 0.18], [ex, 1.62, lz - 0.04], [ex + 0.28, 0.18, lz - 0.18]], 0.018, 5, colParota, {
          groundY: 0.18,
        });
        mbIron.addTube([[ex, 1.62, lz - 0.04], [ex, 0.18, lz + 0.28]], 0.018, 5, colParota, { groundY: 0.18 });
        mbMark.addBox(ex, 1.08, lz - 0.11, 0.68, 0.52, 0.04, i % 2 === 0 ? colOrange : colOchreTapatio, { groundY: 0.8 });

        // Young Tabachin tree on camellon
        mbBot.addTreeCluster(lx + 4.4, 0.18, lz, 1, 0.0, 6.2, colTrunk, i % 2 === 0 ? colTabachinFlame : colJadeLight, {
          seed: 1860 + i * 31,
          trunkSegs: 8,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: 0.18,
        });
      }
    }

    partNodeMap.set("street_asphalt_markings", scene.addNode({ name: "street_asphalt_markings", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_ramps — Continuous 0.16m Banquetas, ADA Ramps, Cocheras & Garden Trees
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_ramps");
    const mbSidewalk = grp.addPrimitive(matBanqueta, "chapalita_banqueta_016m");
    const mbTactile = grp.addPrimitive(matGlow, "chapalita_tactile_domes");
    const mbIron = grp.addPrimitive(matIron, "chapalita_bollards_benches");
    const mbTrees = grp.addPrimitive(matBotanical, "chapalita_tabachin_primavera");

    const evalSidewalkH = (x, z, curbDist) => {
      if (curbDist <= 0.0) return 0.0;
      let h = curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160;

      // 4 Corner ADA wheelchair ramps at (+-19.6, +14.7) & (+-19.6, -14.3)
      for (const cx of [-19.6, 19.6]) {
        for (const cz of [14.7, -14.3]) {
          const d = Math.hypot((x - cx) * 0.85, (z - cz) * 0.85);
          if (d < 1.55) {
            h = Math.min(h, 0.160 * clamp((d - 0.35) / 1.20, 0.04, 1.0));
          }
        }
      }

      // West (-X) sloped residential cochera driveway: X in [-20.6, -18.0], Z in [-6.8, -2.4]
      if (x < -17.9 && z > -7.2 && z < -2.0) {
        const across = clamp((x - (-20.6)) / 2.5, 0.03, 1.0);
        const flare = z < -6.4 ? (-6.4 - z) / 0.8 : z > -2.8 ? (z - (-2.8)) / 0.8 : 0.0;
        h = Math.min(h, 0.160 * clamp(Math.max(across, flare), 0.03, 1.0));
      }
      // East (+X) sloped residential cochera driveway: X in [18.0, 20.6], Z in [2.2, 6.6]
      if (x > 17.9 && z > 1.8 && z < 7.0) {
        const across = clamp((20.6 - x) / 2.5, 0.03, 1.0);
        const flare = z < 2.6 ? (2.6 - z) / 0.8 : z > 6.2 ? (z - 6.2) / 0.8 : 0.0;
        h = Math.min(h, 0.160 * clamp(Math.max(across, flare), 0.03, 1.0));
      }

      const gx = Math.abs(((x % 1.15) + 1.15) % 1.15 - 0.575);
      const gz = Math.abs(((z % 1.15) + 1.15) % 1.15 - 0.575);
      if (h > 0.145 && (gx > 0.535 || gz > 0.535)) h -= 0.004;
      return h;
    };

    const evalSidewalkCol = (x, z, curbDist) => {
      if (curbDist < 0.24) return colCurb;
      if (z >= 12.0 && Math.abs(z - 13.6) < 0.34) return colTejaRed; // Chapalita terracotta tile border!
      const checker = ((Math.floor(x / 1.15) + Math.floor(z / 1.15)) & 1) === 0;
      return checker ? colBanqueta : shadeColor(colBanqueta, 0.95);
    };

    // 4-sided continuous 0.16m banquetas surrounding [-17.5..17.5] x [-12.0..12.0] megablock
    addHorizontalReliefGrid(mbSidewalk, -20.6, 20.6, 12.0, 15.6, 90, 14, (x, z) => {
      const cd = Math.min(20.6 - Math.abs(x), 15.6 - z);
      return { y: evalSidewalkH(x, z, cd), color: evalSidewalkCol(x, z, cd), ao: 1.0 };
    }, { groundY: 0.0 });
    addHorizontalReliefGrid(mbSidewalk, -20.6, 20.6, -15.2, -12.0, 78, 12, (x, z) => {
      const cd = Math.min(20.6 - Math.abs(x), z - (-15.2));
      return { y: evalSidewalkH(x, z, cd), color: evalSidewalkCol(x, z, cd), ao: 1.0 };
    }, { groundY: 0.0 });
    addHorizontalReliefGrid(mbSidewalk, -20.6, -17.5, -12.0, 12.0, 14, 56, (x, z) => {
      const cd = x - (-20.6);
      return { y: evalSidewalkH(x, z, cd), color: evalSidewalkCol(x, z, cd), ao: 1.0 };
    }, { groundY: 0.0 });
    addHorizontalReliefGrid(mbSidewalk, 17.5, 20.6, -12.0, 12.0, 14, 56, (x, z) => {
      const cd = 20.6 - x;
      return { y: evalSidewalkH(x, z, cd), color: evalSidewalkCol(x, z, cd), ao: 1.0 };
    }, { groundY: 0.0 });

    // 4 Corner ADA yellow tactile dome mats + wrought-iron bollards
    for (const [cx, cz, sx, sz] of [
      [-19.55, 14.65, -1, 1],
      [19.55, 14.65, 1, 1],
      [-19.55, -14.25, -1, -1],
      [19.55, -14.25, 1, -1],
    ]) {
      mbTactile.addBox(cx, 0.055, cz + sz * 0.28, 1.15, 0.022, 0.58, colTrafficAmber, { skipBottom: true, aoStrength: 0.06 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbTactile.addCylinder(cx + dx * 0.14, 0.066, cz + sz * 0.28 + dz * 0.15, 0.028, 0.018, 0.014, 6, colWarmWindow, {
            capBottom: false,
            aoStrength: 0.05,
          });
        }
      }
      for (const [ox, oz] of [[-1.1, 0.1], [0.1, -1.1]]) {
        const bx = cx - sx * ox * 0.75;
        const bz = cz - sz * oz * 0.75;
        mbIron.addCylinder(bx, 0.15, bz, 0.10, 0.085, 0.82, 12, colWroughtIron, { flutes: 6, groundY: 0.15 });
        mbIron.addSphere(bx, 0.97, bz, 0.09, 0.08, 0.09, 6, 10, colBrass, { groundY: 0.15 });
      }
    }

    // 10 Off-asphalt sidewalk garden tree pits + Chapalita Tabachin & Primavera trees (clear of X=-6 & X=+8!)
    const frontTrees = [-15.4, -11.2, -1.5, 3.3, 12.6, 16.0];
    for (let i = 0; i < frontTrees.length; i++) {
      const tx = frontTrees[i];
      const tz = 14.25;
      mbSidewalk.addRing(tx, 0.158, tz, 0.60, 0.84, 0.16, 14, colCanteraRosa, { groundY: 0.16 });
      mbIron.addRing(tx, 0.162, tz, 0.24, 0.59, 0.025, 12, colWroughtIron, { groundY: 0.16 });
      const canopyCol = i % 3 === 0 ? colTabachinFlame : (i % 3 === 1 ? colPrimaveraGold : colJade);
      mbTrees.addTreeCluster(tx, 0.16, tz, 1, 0.0, 6.9 + (i % 3) * 0.6, colTrunk, canopyCol, {
        seed: 1865 + i * 43,
        trunkSegs: 9,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
    }
    for (let i = 0; i < 4; i++) {
      const tx = -13.0 + i * 8.6;
      const tz = -13.85;
      mbSidewalk.addRing(tx, 0.158, tz, 0.56, 0.78, 0.14, 12, colCanteraDorado, { groundY: 0.16 });
      mbTrees.addTreeCluster(tx, 0.16, tz, 1, 0.0, 6.4 + (i % 2) * 0.7, colTrunk, i % 2 === 0 ? colJade : colJadeLight, {
        seed: 1920 + i * 37,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 9,
        groundY: 0.16,
      });
    }

    // 4 Wrought-iron colonial garden benches along Av. Guadalupe promenade
    for (const bx of [-13.4, -3.3, 5.2, 14.3]) {
      const bz = 13.15;
      for (let s = 0; s < 4; s++) {
        mbIron.addBox(bx, 0.58, bz - 0.18 + s * 0.11, 1.64, 0.035, 0.085, colParota, { groundY: 0.16 });
        mbIron.addBox(bx, 0.74 + s * 0.10, bz - 0.24, 1.64, 0.08, 0.035, colParota, { groundY: 0.16 });
      }
      for (const lx of [-0.68, 0.68]) {
        mbIron.addTube([
          [bx + lx, 0.16, bz + 0.18],
          [bx + lx, 0.58, bz + 0.16],
          [bx + lx, 0.58, bz - 0.22],
          [bx + lx, 1.08, bz - 0.26],
        ], 0.028, 7, colWroughtIron, { groundY: 0.16 });
      }
    }

    partNodeMap.set("banqueta_016m_ramps", scene.addNode({ name: "banqueta_016m_ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main — Exact (localX: -6.0, localZ: +12.0, widthM: 2.4, heightM: 3.2)
  //    Escuela Tapatia Carved Cantera Portal — 100% OPEN X in [-7.20, -4.80], Y in [0.16, 3.36]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbStone = grp.addPrimitive(matCantera, "chapalita_main_portal_stone");
    const mbIron = grp.addPrimitive(matIron, "chapalita_main_portal_iron");
    const mbGlass = grp.addPrimitive(matGlass, "chapalita_main_open_doors");
    const mbGlow = grp.addPrimitive(matGlow, "chapalita_main_lanterns");

    const ex = -6.0;
    const ez = 12.0;

    mbStone.addBox(ex, 0.163, ez, 2.54, 0.008, 0.66, colCreamStucco, { skipBottom: true, groundY: 0.16 });
    mbIron.addBox(ex, 0.168, ez + 0.18, 2.38, 0.006, 0.08, colBrass, { skipBottom: true, groundY: 0.16 });

    // Twin fluted Escuela Tapatia cantera dorado columns OUTSIDE [-7.20, -4.80] (at X = -6 +- 1.54)
    for (const sx of [-1, 1]) {
      const px = ex + sx * 1.54;
      mbStone.addLathe(px, 0.16, ez + 0.24, [
        [0.34, 0.00], [0.34, 0.22], [0.28, 0.30], [0.25, 0.44], [0.21, 0.50],
      ], 16, colCanteraRosa, { groundY: 0.16 });
      mbStone.addCylinder(px, 0.66, ez + 0.24, 0.21, 0.19, 2.48, 16, colCanteraDorado, {
        flutes: 14,
        fluteDepth: 0.09,
        rings: 4,
        entasis: 0.012,
        groundY: 0.16,
      });
      mbStone.addLathe(px, 3.14, ez + 0.24, [
        [0.19, 0.00], [0.24, 0.10], [0.30, 0.22], [0.34, 0.32],
      ], 16, colCanteraRosa, { groundY: 3.1 });
      mbStone.addBox(ex + sx * 1.32, 1.82, ez - 0.16, 0.16, 3.32, 0.78, colCreamStucco, { groundY: 0.16 });
    }

    // Carved stone entablature + projecting terracotta barrel-tile portal hood ABOVE Y = 3.46m!
    mbStone.addBox(ex, 3.64, ez + 0.10, 3.74, 0.38, 0.90, colCanteraRosa, { groundY: 3.4 });
    mbStone.addPitchedTileRoof(ex, 3.82, ez + 0.86, 3.88, 0.52, 1.56, colTejaRed, {
      ridgeAlong: "x",
      singleSlope: true,
      yaw: Math.PI * 0.5,
      overhang: 0.16,
      tilePitch: 0.34,
      groundY: 3.6,
    });
    // Wrought-iron bracket scrolls & twin hanging colonial amber lanterns (bottom at Y = 3.44m > 3.36m!)
    for (const sx of [-1, 1]) {
      mbIron.addTube([
        [ex + sx * 1.48, 3.02, ez + 0.20],
        [ex + sx * 1.48, 3.48, ez + 0.86],
        [ex + sx * 1.48, 3.62, ez + 1.48],
      ], 0.024, 7, colWroughtIron, { groundY: 3.0 });
      mbGlow.addLathe(ex + sx * 1.48, 3.44, ez + 1.32, [
        [0.05, 0.0], [0.14, 0.12], [0.12, 0.26], [0.03, 0.32],
      ], 8, colWarmWindow, { aoStrength: 0.03, groundY: 3.4 });
    }

    // Open inward-swung glass & wrought-iron gallery doors tucked at X = -7.15 & -4.85 (Z = 11.92 -> 10.78)
    for (const sx of [-1, 1]) {
      const dx = ex + sx * 1.15;
      mbGlass.addBox(dx, 1.74, ez - 0.58, 0.035, 3.06, 1.10, colGlassTint, { groundY: 0.16 });
      mbIron.addBox(dx, 0.23, ez - 0.58, 0.055, 0.12, 1.12, colWroughtIron, { groundY: 0.16 });
      mbIron.addBox(dx, 3.24, ez - 0.58, 0.055, 0.10, 1.12, colWroughtIron, { groundY: 3.0 });
      mbIron.addTube([[dx - sx * 0.035, 1.14, ez - 0.98], [dx - sx * 0.035, 2.12, ez - 0.98]], 0.016, 7, colBrass, {
        groundY: 1.0,
      });
    }

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_secondary — Exact (localX: +8.0, localZ: +12.0, widthM: 2.2, heightM: 3.0)
  //    Chapalita Cafe & Panaderia Zaguán — 100% OPEN X in [+6.90, +9.10], Y in [0.16, 3.16]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_secondary");
    const mbTerra = grp.addPrimitive(matTerracotta, "chapalita_sec_arch_awning");
    const mbStone = grp.addPrimitive(matCantera, "chapalita_sec_pilasters");
    const mbIron = grp.addPrimitive(matIron, "chapalita_sec_ironwork");
    const mbGlass = grp.addPrimitive(matGlass, "chapalita_sec_open_doors");
    const mbGlow = grp.addPrimitive(matGlow, "chapalita_sec_bulbs");

    const sx0 = 8.0;
    const sz0 = 12.0;

    mbTerra.addBox(sx0, 0.163, sz0, 2.34, 0.008, 0.58, colTejaRed, { skipBottom: true, groundY: 0.16 });
    mbIron.addBox(sx0, 0.168, sz0 + 0.16, 2.18, 0.006, 0.07, colBrass, { skipBottom: true, groundY: 0.16 });

    for (const dir of [-1, 1]) {
      const px = sx0 + dir * 1.34;
      mbStone.addBox(px, 0.34, sz0 + 0.16, 0.42, 0.36, 0.48, colCanteraDorado, { groundY: 0.16 });
      mbStone.addCylinder(px, 0.52, sz0 + 0.18, 0.17, 0.155, 2.48, 14, colCreamStucco, {
        flutes: 10,
        rings: 3,
        groundY: 0.16,
      });
      mbStone.addBox(px, 3.10, sz0 + 0.18, 0.44, 0.20, 0.50, colCanteraDorado, { groundY: 3.0 });
      mbStone.addBox(sx0 + dir * 1.18, 1.70, sz0 - 0.14, 0.14, 3.08, 0.72, colCreamStucco, { groundY: 0.16 });

      // Flanking Chapalita terracotta urns with agaves at X = 8.0 +- 1.74
      const ux = sx0 + dir * 1.74;
      const uz = sz0 + 0.52;
      mbTerra.addLathe(ux, 0.16, uz, [
        [0.18, 0.00], [0.27, 0.16], [0.32, 0.40], [0.28, 0.56], [0.33, 0.62], [0.24, 0.62],
      ], 14, colTejaRed, { groundY: 0.16 });
      for (let k = 0; k < 7; k++) {
        const a = (Math.PI * 2 * k) / 7;
        mbStone.addTube([
          [ux, 0.72, uz],
          [ux + Math.cos(a) * 0.24, 0.96, uz + Math.sin(a) * 0.24],
          [ux + Math.cos(a) * 0.36, 1.08, uz + Math.sin(a) * 0.36],
        ], 0.032, 5, colAgave, { groundY: 0.7 });
      }
    }

    // Carved ochre arch crown strictly ABOVE Y = 3.20m + striped ochre/cream awning
    mbStone.addBox(sx0, 3.32, sz0 + 0.06, 3.16, 0.24, 0.76, colOchreTapatio, { groundY: 3.1 });
    mbTerra.addArch(sx0, 3.44, sz0 + 0.16, 2.96, 0.92, 0.38, 0.28, 16, colTejaRed, {
      spandrel: true,
      keystone: true,
      groundY: 3.2,
    });

    const nStripes = 11;
    const awW = 3.08;
    for (let i = 0; i < nStripes; i++) {
      const xa = sx0 - awW * 0.5 + (awW * i) / nStripes;
      const xb = sx0 - awW * 0.5 + (awW * (i + 1)) / nStripes;
      const cStripe = i % 2 === 0 ? colOchreTapatio : colCreamStucco;
      mbTerra.addFlatQuad([xa, 3.72, sz0 + 0.06], [xb, 3.72, sz0 + 0.06], [xb, 3.38, sz0 + 1.42], [xa, 3.38, sz0 + 1.42], cStripe, {
        groundY: 3.2,
      });
      mbTerra.addFlatQuad([xa, 3.36, sz0 + 1.42], [xb, 3.36, sz0 + 1.42], [xb, 3.70, sz0 + 0.06], [xa, 3.70, sz0 + 0.06], shadeColor(cStripe, 0.85), {
        groundY: 3.2,
      });
      mbTerra.addBox((xa + xb) * 0.5, 3.29, sz0 + 1.42, (xb - xa) * 0.94, 0.16, 0.03, cStripe, { groundY: 3.2 });
    }
    for (let b = 0; b < 5; b++) {
      mbGlow.addSphere(sx0 - 1.04 + b * 0.52, 3.32, sz0 + 1.10, 0.048, 0.062, 0.048, 7, 10, colWarmWindow, {
        aoStrength: 0.04,
        groundY: 3.0,
      });
    }

    // Open inward-folded French glass leaves tucked at X = 6.95 & 9.05 (Z = 11.90 -> 10.90)
    for (const dir of [-1, 1]) {
      const dx = sx0 + dir * 1.05;
      mbGlass.addBox(dx, 1.64, sz0 - 0.50, 0.032, 2.86, 0.98, colGlassTint, { groundY: 0.16 });
      mbIron.addBox(dx, 1.64, sz0 - 0.50, 0.048, 0.05, 0.98, colWroughtIron, { groundY: 1.5 });
      mbIron.addTube([[dx - dir * 0.035, 1.15, sz0 - 0.88], [dx - dir * 0.035, 1.85, sz0 - 0.88]], 0.015, 7, colBrass, {
        groundY: 1.0,
      });
    }

    partNodeMap.set("entrance_secondary", scene.addNode({ name: "entrance_secondary", mesh: grp.index }));
  }

  // =========================================================================
  // 5. hollow_foyer_ground — Two Furnished 5.2m..5.8m-Deep Chapalita Ground Foyers!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("hollow_foyer_ground");
    const mbShell = grp.addPrimitive(matCantera, "chapalita_foyer_shells");
    const mbWood = grp.addPrimitive(matTerracotta, "chapalita_foyer_furniture");
    const mbIron = grp.addPrimitive(matIron, "chapalita_foyer_iron_brass");
    const mbGlow = grp.addPrimitive(matGlow, "chapalita_foyer_chandeliers");

    // ----- FOYER A (Art & Book Gallery Foyer behind entrance_main at X=-6, Z=12): X in [-10.8, -1.8], Z in [6.2, 12.0] (5.8m deep!) -----
    addHorizontalReliefGrid(mbShell, -10.8, -1.8, 6.2, 12.0, 22, 16, (x, z) => {
      const tx = Math.abs(((x % 0.75) + 0.75) % 0.75 - 0.375);
      const tz = Math.abs(((z % 0.75) + 0.75) % 0.75 - 0.375);
      const groove = (tx > 0.335 || tz > 0.335) ? -0.003 : 0.0;
      const checker = ((Math.floor(x / 0.75) + Math.floor(z / 0.75)) & 1) === 0;
      return { y: 0.162 + groove, color: checker ? colCreamStucco : colOchreTapatio, ao: 0.94 };
    }, { groundY: 0.16 });

    // Parota wood-beamed ceiling of Foyer A at Y = 3.84m
    addHorizontalReliefGrid(mbShell, -10.8, -1.8, 6.2, 12.0, 16, 12, (x, z) => {
      const beam = Math.abs(((x % 1.50) + 1.50) % 1.50 - 0.75) < 0.10;
      return { y: beam ? 3.74 : 3.86, color: beam ? colParota : colCreamStucco, ao: 0.92 };
    }, { flipDown: true, groundY: 3.5 });

    // Foyer A gallery walls with warm backlit painting niches
    addVerticalFacadeRelief(mbShell, "+Z", 6.22, -10.8, -1.8, 0.16, 3.86, 28, 10, (x, y) => {
      const artFrame = (Math.abs(x - (-8.6)) < 0.9 || Math.abs(x - (-6.0)) < 1.1 || Math.abs(x - (-3.4)) < 0.9) && y > 1.2 && y < 2.95;
      return {
        relief: artFrame ? 0.06 : 0.02,
        color: artFrame ? colTejaRed : colCreamStucco,
        ao: 0.90,
      };
    }, { groundY: 0.16 });
    addVerticalFacadeRelief(mbShell, "+X", -10.78, 6.2, 11.95, 0.16, 3.86, 16, 8, (z, y) => {
      const shelf = Math.abs(((y % 0.68) + 0.68) % 0.68 - 0.34) > 0.28 && y > 0.6 && y < 3.1;
      return { relief: shelf ? 0.14 : 0.02, color: shelf ? colParota : colCreamStucco, ao: 0.88 };
    }, { groundY: 0.16 });
    addVerticalFacadeRelief(mbShell, "-X", -1.82, 6.2, 11.95, 0.16, 3.86, 16, 8, () => ({
      relief: 0.02,
      color: colCanteraDorado,
      ao: 0.88,
    }), { groundY: 0.16 });

    // Gallery curator desk (X = -8.5, Z = 8.3 — clear of X=-6.0 walkway!) & sculpture plinths + reading sofa (X = -3.3)
    mbWood.addLathe(-8.50, 0.16, 8.30, [
      [1.02, 0.00], [1.02, 0.14], [0.95, 0.18], [0.95, 0.96], [1.06, 1.02], [1.06, 1.08], [0.66, 1.08], [0.66, 0.18],
    ], 20, colParota, { groundY: 0.16 });
    mbWood.addBox(-2.60, 0.44, 8.95, 0.78, 0.42, 2.25, colOchreTapatio, { groundY: 0.16 });
    mbWood.addBox(-2.26, 0.82, 8.95, 0.20, 0.56, 2.25, colTerraDeep, { groundY: 0.16 });
    mbShell.addCylinder(-3.60, 0.16, 8.95, 0.18, 0.14, 0.38, 14, colWroughtIron, { groundY: 0.16 });
    mbShell.addCylinder(-3.60, 0.54, 8.95, 0.52, 0.52, 0.05, 18, colCanteraRosa, { groundY: 0.5 });
    // Flush rear gallery feature canvas & brass elevator doors
    mbGlow.addBox(-6.0, 2.08, 6.30, 1.90, 1.30, 0.04, colWarmWindow, { aoStrength: 0.04, groundY: 1.5 });
    for (const exOff of [-0.45, 0.45]) {
      mbIron.addBox(-3.4 + exOff, 1.34, 6.30, 0.84, 2.32, 0.05, colBrass, { groundY: 0.16 });
    }
    // 6 High-clearance wrought-iron ring chandeliers (bottom > 3.40m!)
    for (const px of [-8.4, -6.0, -3.6]) {
      for (const pz of [7.8, 10.2]) {
        mbIron.addCylinder(px, 3.52, pz, 0.02, 0.02, 0.34, 8, colWroughtIron, { groundY: 3.4 });
        mbIron.addRing(px, 3.50, pz, 0.28, 0.33, 0.05, 16, colWroughtIron, { groundY: 3.4 });
        mbGlow.addSphere(px, 3.52, pz, 0.12, 0.11, 0.12, 8, 12, colWarmWindow, { aoStrength: 0.03 });
      }
    }

    // ----- FOYER B (Chapalita Roastery & Panaderia behind entrance_secondary at X=+8, Z=12): X in [4.2, 11.8], Z in [6.8, 12.0] (5.2m deep!) -----
    addHorizontalReliefGrid(mbShell, 4.2, 11.8, 6.8, 12.0, 18, 14, (x, z) => {
      const tx = Math.abs(((x % 0.58) + 0.58) % 0.58 - 0.29);
      const tz = Math.abs(((z % 0.58) + 0.58) % 0.58 - 0.29);
      const groove = (tx > 0.25 || tz > 0.25) ? -0.004 : 0.0;
      return { y: 0.162 + groove, color: groove < 0 ? colParota : colTejaRed, ao: 0.94 };
    }, { groundY: 0.16 });

    addHorizontalReliefGrid(mbShell, 4.2, 11.8, 6.8, 12.0, 14, 10, (x, z) => {
      const beam = Math.abs(((z % 1.04) + 1.04) % 1.04 - 0.52) < 0.09;
      return { y: beam ? 3.54 : 3.64, color: beam ? colParota : colCreamStucco, ao: 0.92 };
    }, { flipDown: true, groundY: 3.4 });

    addVerticalFacadeRelief(mbShell, "+Z", 6.82, 4.2, 11.8, 0.16, 3.64, 22, 9, (x, y) => {
      const niche = Math.sin((x - 4.2) * 1.65) > 0.35 && y > 0.9 && y < 2.85 ? -0.10 : 0.02;
      return { relief: niche, color: niche < 0 ? colOchreTapatio : colCreamStucco, ao: 0.90 };
    }, { groundY: 0.16 });
    addVerticalFacadeRelief(mbShell, "+X", 4.22, 6.8, 11.95, 0.16, 3.64, 14, 8, () => ({
      relief: 0.02,
      color: colCanteraDorado,
      ao: 0.88,
    }), { groundY: 0.16 });
    addVerticalFacadeRelief(mbShell, "-X", 11.78, 6.8, 11.95, 0.16, 3.64, 14, 8, () => ({
      relief: 0.02,
      color: colCanteraDorado,
      ao: 0.88,
    }), { groundY: 0.16 });

    // Roastery counter (X = 10.35, Z = 8.9) + copper coffee roaster drum + 3 bistro tables (X = 5.55)
    mbWood.addBox(10.35, 0.66, 8.90, 0.86, 1.00, 3.10, colParota, { groundY: 0.16 });
    mbShell.addBox(10.35, 1.19, 8.90, 0.98, 0.06, 3.22, colCreamStucco, { groundY: 1.0 });
    mbIron.addCylinder(10.40, 1.22, 8.10, 0.18, 0.16, 0.52, 14, colBrass, { groundY: 1.2 });
    mbIron.addCylinder(10.40, 1.74, 8.10, 0.06, 0.14, 0.22, 12, colBrass, { groundY: 1.7 });

    for (const tz of [8.0, 9.4, 10.8]) {
      mbIron.addCylinder(5.55, 0.16, tz, 0.20, 0.06, 0.72, 12, colWroughtIron, { groundY: 0.16 });
      mbShell.addCylinder(5.55, 0.88, tz, 0.42, 0.42, 0.04, 16, colCreamStucco, { groundY: 0.8 });
      mbGlow.addCylinder(5.55, 0.92, tz, 0.06, 0.04, 0.14, 10, colWarmWindow, { aoStrength: 0.04 });
      for (const czOff of [-0.54, 0.54]) {
        const cyZ = tz + czOff;
        mbWood.addCylinder(5.55, 0.58, cyZ, 0.19, 0.19, 0.04, 12, colParota, { groundY: 0.5 });
        mbIron.addTube([
          [5.38, 0.16, cyZ - 0.14], [5.38, 0.58, cyZ], [5.72, 0.58, cyZ], [5.72, 0.16, cyZ + 0.14],
        ], 0.016, 6, colWroughtIron, { groundY: 0.16 });
      }
    }

    // 4 High-clearance copper dome pendant lamps (bottom > 3.22m!)
    for (const px of [6.1, 9.7]) {
      for (const pz of [8.2, 10.4]) {
        mbIron.addCylinder(px, 3.30, pz, 0.018, 0.018, 0.32, 8, colBrass, { groundY: 3.2 });
        mbIron.addLathe(px, 3.24, pz, [[0.22, 0.0], [0.18, 0.12], [0.04, 0.16]], 14, colBrass, { groundY: 3.2 });
        mbGlow.addSphere(px, 3.24, pz, 0.08, 0.06, 0.08, 7, 10, colWarmWindow, { aoStrength: 0.03 });
      }
    }

    partNodeMap.set("hollow_foyer_ground", scene.addNode({ name: "hollow_foyer_ground", mesh: grp.index }));
  }

  // =========================================================================
  // 6. buildings_4_facades — 4 Escuela Tapatia / Chapalita Garden-City Volumes,
  //    Corner Mirador Cupola, Courtyard Fountain Patio & 100% Open Portals at (-6,12) & (+8,12)!
  // =========================================================================
  const roofVolumes = [
    { name: "SW_Escuela_Tapatia_Gallery", x0: -17.5, x1: -1.0, z0: 0.0, z1: 12.0, topY: 15.6, wallCol: colOchreTapatio, trimCol: colCanteraDorado, whiteRoof: false },
    { name: "SE_Chapalita_Casona_Cafe", x0: -1.0, x1: 17.5, z0: 0.0, z1: 12.0, topY: 13.0, wallCol: colCreamStucco, trimCol: colTejaRed, whiteRoof: false },
    { name: "NW_Jardin_Residencial", x0: -17.5, x1: -0.5, z0: -12.0, z1: 0.0, topY: 14.4, wallCol: colCanteraRosa, trimCol: colCreamStucco, whiteRoof: true },
    { name: "NE_Glorieta_Suites", x0: -0.5, x1: 17.5, z0: -12.0, z1: 0.0, topY: 16.8, wallCol: colCreamStucco, trimCol: colCanteraDorado, whiteRoof: true },
  ];

  {
    const grp = scene.createMeshGroup("buildings_4_facades");
    const mbNorthSouth = grp.addPrimitive(matCantera, "chapalita_ns_facades");
    const mbEastWest = grp.addPrimitive(matTerracotta, "chapalita_ew_facades_eaves");
    const mbPatio = grp.addPrimitive(matCantera, "chapalita_courtyard_fountain_patio");
    const mbIron = grp.addPrimitive(matIron, "chapalita_wrought_iron_balconies");
    const mbGlass = grp.addPrimitive(matGlass, "chapalita_facade_windows");
    const mbGlow = grp.addPrimitive(matGlow, "chapalita_facade_lanterns");

    const makeChapalitaWallEval = (baseCol, trimCol, bayPitch = 2.60, floorPitch = 3.10) => (s, y) => {
      const localBay = ((s % bayPitch) + bayPitch) % bayPitch;
      const bayFrac = localBay / bayPitch;
      const localFl = (y - 4.00) % floorPitch;
      const flFrac = localFl / floorPitch;

      const isPilaster = bayFrac < 0.13 || bayFrac > 0.87;
      const isBand = flFrac < 0.12 || flFrac > 0.88;
      const isSill = flFrac >= 0.12 && flFrac < 0.19;
      // Arched top window silhouette characteristic of Chapalita!
      const dxWin = (bayFrac - 0.50) / 0.30;
      const archTop = 0.72 + 0.09 * Math.sqrt(Math.max(0, 1.0 - dxWin * dxWin));
      const isWindow = !isPilaster && Math.abs(dxWin) <= 1.0 && flFrac >= 0.19 && flFrac <= archTop;

      if (isWindow) {
        const mulS = Math.abs(bayFrac - 0.50) < 0.026;
        const mulY = Math.abs(flFrac - 0.48) < 0.025;
        if (mulS || mulY) return { relief: -0.08, color: colWroughtIron, ao: 0.86 };
        const glow = 0.78 + 0.22 * Math.sin(s * 0.75 + y * 1.08);
        return { relief: -0.18, color: mixRgba(colGlassTint, colWarmWindow, glow > 0.80 ? 0.66 : 0.25), ao: 0.96 };
      }
      if (isSill) return { relief: 0.11, color: trimCol, ao: 1.02 };
      if (isBand) return { relief: 0.08, color: trimCol, ao: 1.0 };
      if (isPilaster) {
        return { relief: 0.07 + Math.sin(bayFrac * Math.PI * 16.0) * 0.018, color: trimCol, ao: 0.98 };
      }
      const course = Math.abs(((y % 0.45) + 0.45) % 0.45 - 0.225) > 0.19 ? -0.015 : 0.0;
      return { relief: 0.02 + course, color: baseCol, ao: 0.97 };
    };

    // ----- A) +Z STREET-FRONT FACADE AT EXACT Z = +12.00m (100% OPEN AT (-6,12) & (+8,12)!) -----
    const buildGroundSpanZ12 = (xA, xB, wallCol, trimCol) => {
      const cols = Math.max(8, Math.round((xB - xA) * 3.8));
      addVerticalFacadeRelief(mbNorthSouth, "+Z", 12.0, xA, xB, 0.16, 4.00, cols, 12, (x, y) => {
        const edgePier = (x - xA < 0.55) || (xB - x < 0.55);
        const midPier = Math.abs(((x - xA) % 3.10) - 1.55) > 1.25;
        const plinth = y < 0.68;
        const frieze = y > 3.38;
        if (edgePier || midPier || plinth || frieze) {
          const groove = Math.abs(((y % 0.42) + 0.42) % 0.42 - 0.21) > 0.18 ? -0.015 : 0.03;
          return { relief: plinth ? 0.06 : groove, color: (plinth || frieze) ? trimCol : wallCol, ao: 0.98 };
        }
        const mullion = Math.abs(((x - xA) % 1.55) - 0.775) < 0.045 || Math.abs(y - 2.65) < 0.045;
        if (mullion) return { relief: -0.06, color: colWroughtIron, ao: 0.88 };
        return { relief: -0.16, color: mixRgba(colGlassTint, colWarmWindow, 0.48), ao: 0.95 };
      }, { groundY: 0.16 });
    };

    buildGroundSpanZ12(-17.50, -7.25, colOchreTapatio, colCanteraDorado);
    buildGroundSpanZ12(-4.75, 6.85, colCreamStucco, colCanteraRosa);
    buildGroundSpanZ12(9.15, 17.50, colCreamStucco, colTejaRed);

    // Lintels strictly ABOVE doorway clear heights (Y >= 3.44 above main, Y >= 3.20 above secondary)
    addVerticalFacadeRelief(mbNorthSouth, "+Z", 12.0, -7.25, -4.75, 3.44, 4.00, 8, 3, () => ({
      relief: 0.03,
      color: colCanteraDorado,
      ao: 0.98,
    }), { groundY: 3.4 });
    addVerticalFacadeRelief(mbNorthSouth, "+Z", 12.0, 6.85, 9.15, 3.20, 4.00, 8, 3, () => ({
      relief: 0.03,
      color: colOchreTapatio,
      ao: 0.98,
    }), { groundY: 3.2 });

    for (const [gx0, gx1] of [[-16.6, -8.0], [-3.9, 1.8], [2.4, 6.0], [10.0, 16.6]]) {
      mbGlass.addBox((gx0 + gx1) * 0.5, 2.04, 11.93, gx1 - gx0, 2.56, 0.03, colGlassTint, { groundY: 0.7 });
    }

    // Upper stories on +Z (Z = +12.0) & -Z (Z = -12.0)
    addVerticalFacadeRelief(
      mbNorthSouth, "+Z", 12.0, -17.5, -1.0, 4.0, 15.6, 68, 48,
      makeChapalitaWallEval(colOchreTapatio, colCanteraDorado, 2.65, 3.10),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbNorthSouth, "+Z", 12.0, -1.0, 17.5, 4.0, 13.0, 72, 42,
      makeChapalitaWallEval(colCreamStucco, colTejaRed, 2.55, 3.00),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbNorthSouth, "-Z", -12.0, -17.5, -0.5, 0.16, 14.4, 68, 52,
      makeChapalitaWallEval(colCanteraRosa, colCreamStucco, 2.60, 3.05),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbNorthSouth, "-Z", -12.0, -0.5, 17.5, 0.16, 16.8, 72, 58,
      makeChapalitaWallEval(colCreamStucco, colCanteraDorado, 2.50, 3.10),
      { groundY: 0.16 }
    );

    // Colonial arched portales on -Z ground floor
    mbEastWest.addArcadeRow(-9.0, 0.16, -12.18, 5, 3.00, 3.72, 0.42, 0.50, colCanteraDorado, { segs: 12, groundY: 0.16 });
    mbEastWest.addArcadeRow(8.5, 0.16, -12.18, 5, 3.05, 3.72, 0.42, 0.50, colCanteraRosa, { segs: 12, groundY: 0.16 });

    // ----- B) -X WEST (X = -17.5) & +X EAST (X = +17.5) FACADES + RECESSED WROUGHT-IRON COCHERA PORTONES -----
    addVerticalFacadeRelief(
      mbEastWest, "-X", -17.5, 0.0, 12.0, 0.16, 15.6, 52, 54,
      makeChapalitaWallEval(colOchreTapatio, colCanteraDorado, 2.40, 3.10),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbEastWest, "-X", -17.5, -12.0, 0.0, 0.16, 14.4, 52, 50,
      (z, y) => {
        if (z > -6.4 && z < -2.8 && y < 3.05) {
          const bar = Math.sin(z * 42.0) * 0.025;
          return { relief: -0.36 + bar, color: colWroughtIron, ao: 0.78 };
        }
        return makeChapalitaWallEval(colCanteraRosa, colCreamStucco, 2.40, 3.05)(z, y);
      },
      { groundY: 0.16 }
    );

    addVerticalFacadeRelief(
      mbEastWest, "+X", 17.5, 0.0, 12.0, 0.16, 13.0, 52, 46,
      (z, y) => {
        if (z > 2.6 && z < 6.2 && y < 3.05) {
          const bar = Math.sin(z * 42.0) * 0.025;
          return { relief: -0.36 + bar, color: colParota, ao: 0.78 };
        }
        return makeChapalitaWallEval(colCreamStucco, colTejaRed, 2.40, 3.00)(z, y);
      },
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbEastWest, "+X", 17.5, -12.0, 0.0, 0.16, 16.8, 52, 56,
      makeChapalitaWallEval(colCreamStucco, colCanteraDorado, 2.40, 3.10),
      { groundY: 0.16 }
    );

    // Signature Chapalita Corner Belvedere Mirador Turret + Barrel-Tile Dome at SW Corner (-17.2, 15.6, +11.7)
    mbEastWest.addCylinder(-16.1, 15.6, 10.6, 1.45, 1.45, 2.40, 16, colOchreTapatio, { flutes: 8, groundY: 15.6 });
    mbEastWest.addLathe(-16.1, 18.0, 10.6, [
      [1.62, 0.00], [1.50, 0.18], [1.18, 0.62], [0.68, 0.96], [0.16, 1.16], [0.0, 1.38],
    ], 16, colTejaRed, { groundY: 18.0 });

    // Pitched Terracotta Barrel-Tile Eave Brow along the SE Casona Street Parapet (X in [-0.5, 17.2], Y = 13.0, Z = 11.4)
    mbEastWest.addPitchedTileRoof(8.3, 13.0, 11.35, 17.2, 0.75, 1.65, colTejaRed, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.42,
      maxCourses: 34,
      groundY: 13.0,
    });

    // ----- C) CENTRAL CHAPALITA COURTYARD GARDEN PATIO & 2-TIER CANTERA FOUNTAIN (X in [-4.0, 4.0], Z in [-4.4, 4.4], Y = 4.0..13.0) -----
    addHorizontalReliefGrid(mbPatio, -4.0, 4.0, -4.4, 4.4, 18, 18, (x, z) => {
      const r = Math.hypot(x, z);
      return { y: 4.02, color: r < 1.85 ? colTejaRed : colCanteraDorado, ao: 0.88 };
    }, { groundY: 4.0 });
    // Sculpted 2-tier Chapalita courtyard cantera fountain at (0, 4.02, 0)
    mbPatio.addRing(0, 4.02, 0, 1.18, 1.42, 0.42, 18, colCanteraRosa, { groundY: 4.0 });
    mbPatio.addLathe(0, 4.02, 0, [
      [0.36, 0.0], [0.24, 0.55], [0.76, 0.74], [0.72, 0.84], [0.20, 0.84],
      [0.16, 1.32], [0.42, 1.46], [0.38, 1.54], [0.10, 1.54], [0.12, 1.82], [0.0, 1.92],
    ], 16, colCanteraRosa, { groundY: 4.0 });

    addVerticalFacadeRelief(mbPatio, "+Z", -4.4, -4.0, 4.0, 4.0, 13.0, 34, 34, makeChapalitaWallEval(colCreamStucco, colCanteraRosa, 2.0, 3.0), { groundY: 4.0 });
    addVerticalFacadeRelief(mbPatio, "-Z", 4.4, -4.0, 4.0, 4.0, 13.0, 34, 34, makeChapalitaWallEval(colCreamStucco, colCanteraRosa, 2.0, 3.0), { groundY: 4.0 });
    addVerticalFacadeRelief(mbPatio, "+X", -4.0, -4.4, 4.4, 4.0, 13.0, 34, 34, makeChapalitaWallEval(colOchreTapatio, colCreamStucco, 2.2, 3.0), { groundY: 4.0 });
    addVerticalFacadeRelief(mbPatio, "-X", 4.0, -4.4, 4.4, 4.0, 13.0, 34, 34, makeChapalitaWallEval(colOchreTapatio, colCreamStucco, 2.2, 3.0), { groundY: 4.0 });

    // Party walls & mitered roofline cornices
    mbNorthSouth.addBox(-1.0, 14.3, 6.0, 0.36, 2.65, 11.9, colOchreTapatio, { groundY: 13.0 });
    mbNorthSouth.addBox(-0.5, 15.6, -6.0, 0.36, 2.45, 11.9, colCreamStucco, { groundY: 14.4 });
    mbEastWest.addBox(-9.0, 15.0, 0.0, 16.9, 1.25, 0.36, colOchreTapatio, { groundY: 14.4 });
    mbEastWest.addBox(8.5, 14.9, 0.0, 17.9, 3.85, 0.36, colCreamStucco, { groundY: 13.0 });

    for (const rv of roofVolumes) {
      const cx = (rv.x0 + rv.x1) * 0.5;
      const cz = (rv.z0 + rv.z1) * 0.5;
      const wx = rv.x1 - rv.x0;
      const dz = rv.z1 - rv.z0;
      mbEastWest.addCorniceProfile(cx, rv.topY - 0.40, cz, wx, 0.36, null, rv.trimCol, {
        wrapRect: [wx, dz],
        height: 0.40,
        groundY: rv.topY - 1.0,
      });
    }

    // 24 Wrought-iron Chapalita balconies across all 4 street facades
    const addChapalitaBalcony = (bx, by, bz, side, widthSpan) => {
      const depth = 0.90;
      const isZ = side === "+Z" || side === "-Z";
      const dir = (side === "+Z" || side === "+X") ? 1 : -1;
      const cx = isZ ? bx : bx + dir * (depth * 0.5);
      const cz = isZ ? bz + dir * (depth * 0.5) : bz;

      mbEastWest.addBox(cx, by, cz, isZ ? widthSpan : depth, 0.16, isZ ? depth : widthSpan, colCanteraDorado, { groundY: by - 0.5 });
      for (const bOff of [-widthSpan * 0.36, widthSpan * 0.36]) {
        const kx = isZ ? bx + bOff : bx + dir * 0.32;
        const kz = isZ ? bz + dir * 0.32 : bz + bOff;
        mbEastWest.addBox(kx, by - 0.20, kz, isZ ? 0.18 : 0.62, 0.26, isZ ? 0.62 : 0.18, colCanteraRosa, { groundY: by - 0.5 });
      }

      const railY = by + 0.98;
      const rOut = depth - 0.08;
      const corners = isZ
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
      mbIron.addTube(corners, 0.025, 6, colWroughtIron, { groundY: by });

      const nBars = Math.max(5, Math.round(widthSpan / 0.24));
      for (let i = 0; i <= nBars; i++) {
        const t = -0.46 + (0.92 * i) / nBars;
        const px = isZ ? bx + widthSpan * t : bx + dir * rOut;
        const pz = isZ ? bz + dir * rOut : bz + widthSpan * t;
        mbIron.addCylinder(px, by + 0.08, pz, 0.013, 0.013, 0.90, 5, colWroughtIron, {
          capTop: false,
          capBottom: false,
          groundY: by,
        });
      }
      mbGlow.addSphere(isZ ? bx : bx + dir * 0.14, by + 2.02, isZ ? bz + dir * 0.14 : bz, 0.075, 0.095, 0.075, 6, 8, colWarmWindow, {
        aoStrength: 0.04,
      });
    };

    for (const bx of [-13.2, -6.0]) {
      for (const by of [7.1, 10.2, 13.2]) addChapalitaBalcony(bx, by, 12.0, "+Z", 2.35);
    }
    for (const bx of [3.2, 12.4]) {
      for (const by of [7.1, 10.1]) addChapalitaBalcony(bx, by, 12.0, "+Z", 2.30);
    }
    for (const bx of [-12.0, -5.0]) {
      for (const by of [7.0, 10.1]) addChapalitaBalcony(bx, by, -12.0, "-Z", 2.40);
    }
    for (const bx of [4.2, 12.2]) {
      for (const by of [7.1, 10.2, 13.3]) addChapalitaBalcony(bx, by, -12.0, "-Z", 2.30);
    }
    for (const bz of [-7.2, 6.0]) {
      addChapalitaBalcony(-17.5, 7.1, bz, "-X", 2.30);
      addChapalitaBalcony(-17.5, 10.2, bz, "-X", 2.30);
    }
    for (const bz of [-6.8, 8.2]) {
      addChapalitaBalcony(17.5, 7.1, bz, "+X", 2.30);
      addChapalitaBalcony(17.5, 10.2, bz, "+X", 2.30);
    }

    partNodeMap.set("buildings_4_facades", scene.addNode({ name: "buildings_4_facades", mesh: grp.index }));
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets — Sloped Membranes, Parapets, Tinacos, Solar, HVAC & Domos
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_waterproof_parapets");
    const mbDeck = grp.addPrimitive(matTerracotta, "chapalita_azotea_membranes");
    const mbParapet = grp.addPrimitive(matCantera, "chapalita_parapets_bulkheads");
    const mbEquip = grp.addPrimitive(matIron, "chapalita_tinacos_solar_hvac");
    const mbDome = grp.addPrimitive(matGlass, "chapalita_skylight_domes");

    for (let idx = 0; idx < roofVolumes.length; idx++) {
      const rv = roofVolumes[idx];
      const yR = rv.topY;
      const cx = (rv.x0 + rv.x1) * 0.5;
      const cz = (rv.z0 + rv.z1) * 0.5;
      const wx = rv.x1 - rv.x0;
      const dz = rv.z1 - rv.z0;
      const deckCol = rv.whiteRoof ? colAzoteaWhite : colAzoteaRed;

      addHorizontalReliefGrid(mbDeck, rv.x0 + 0.32, rv.x1 - 0.32, rv.z0 + 0.32, rv.z1 - 0.32, 18, 14, (x, z, u, v) => {
        const bowl = 0.06 * (Math.abs(u - 0.5) + Math.abs(v - 0.5));
        const seam = Math.abs(((x % 1.1) + 1.1) % 1.1 - 0.55) > 0.51 ? 0.008 : 0.0;
        return { y: yR + bowl + seam, color: deckCol, ao: 1.0 };
      }, { groundY: yR });

      const pH = 1.02;
      const pT = 0.32;
      mbParapet.addBox(cx, yR + pH * 0.5, rv.z1 - pT * 0.5, wx, pH, pT, rv.wallCol, { groundY: yR });
      mbParapet.addBox(cx, yR + pH * 0.5, rv.z0 + pT * 0.5, wx, pH, pT, rv.wallCol, { groundY: yR });
      mbParapet.addBox(rv.x0 + pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, rv.wallCol, { groundY: yR });
      mbParapet.addBox(rv.x1 - pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, rv.wallCol, { groundY: yR });
      mbParapet.addBox(cx, yR + pH + 0.04, rv.z1 - pT * 0.5, wx + 0.08, 0.08, pT + 0.10, rv.trimCol, { groundY: yR + pH });
      mbParapet.addBox(cx, yR + pH + 0.04, rv.z0 + pT * 0.5, wx + 0.08, 0.08, pT + 0.10, rv.trimCol, { groundY: yR + pH });
      mbParapet.addBox(rv.x0 + pT * 0.5, yR + pH + 0.04, cz, pT + 0.10, 0.08, dz + 0.08, rv.trimCol, { groundY: yR + pH });
      mbParapet.addBox(rv.x1 - pT * 0.5, yR + pH + 0.04, cz, pT + 0.10, 0.08, dz + 0.08, rv.trimCol, { groundY: yR + pH });

      // Stair bulkhead
      const bx = cx - wx * 0.22;
      const bz = cz - dz * 0.18;
      mbParapet.addBox(bx, yR + 1.25, bz, 3.0, 2.50, 2.6, colCreamStucco, { groundY: yR });
      mbDeck.addBox(bx, yR + 2.56, bz, 3.24, 0.12, 2.84, colTejaRed, { groundY: yR + 2.4 });

      // Ribbed Rotoplas Tinaco + plumbing
      const tx = cx + wx * 0.24;
      const tz = cz - dz * 0.24;
      mbDeck.addBox(tx, yR + 0.34, tz, 1.46, 0.68, 1.46, colTejaRed, { groundY: yR });
      mbEquip.addLathe(tx, yR + 0.68, tz, [
        [0.00, 0.00], [0.56, 0.00], [0.58, 0.18], [0.55, 0.24],
        [0.59, 0.36], [0.55, 0.44], [0.59, 0.60], [0.55, 0.68],
        [0.59, 0.86], [0.55, 0.94], [0.58, 1.12], [0.46, 1.28],
        [0.24, 1.34], [0.24, 1.44], [0.00, 1.46],
      ], 20, idx % 2 === 0 ? colTinacoBlack : colTinacoSand, { groundY: yR + 0.68 });
      mbEquip.addTube([[tx - 0.56, yR + 0.82, tz], [tx - 1.12, yR + 0.82, tz], [tx - 1.12, yR + 0.06, tz]], 0.025, 7, colBrass, {
        groundY: yR,
      });

      // Evacuated-tube solar water heater
      const sx = cx + wx * 0.22;
      const sz = cz + dz * 0.16;
      mbEquip.addTube([[sx - 0.72, yR + 0.90, sz - 0.52], [sx + 0.72, yR + 0.90, sz - 0.52]], 0.19, 15, colSilverWarm, {
        groundY: yR,
      });
      for (let t = 0; t < 10; t++) {
        const txTube = sx - 0.63 + t * 0.14;
        mbEquip.addTube([[txTube, yR + 0.82, sz - 0.44], [txTube, yR + 0.22, sz + 0.80]], 0.028, 7, colWroughtIron, {
          groundY: yR,
        });
      }

      // HVAC condenser & pyramidal skylight domo
      const hx = cx - wx * 0.22;
      const hz = cz + dz * 0.20;
      mbEquip.addBox(hx, yR + 0.52, hz, 1.80, 0.94, 1.22, colSilverWarm, { groundY: yR });
      mbEquip.addRing(hx - 0.40, yR + 1.00, hz, 0.29, 0.37, 0.06, 16, colWroughtIron, { groundY: yR + 0.9 });
      mbEquip.addRing(hx + 0.40, yR + 1.00, hz, 0.29, 0.37, 0.06, 16, colWroughtIron, { groundY: yR + 0.9 });

      mbParapet.addBox(cx + 0.2, yR + 0.18, cz, 1.88, 0.32, 1.88, rv.trimCol, { groundY: yR });
      mbDome.addLathe(cx + 0.2, yR + 0.34, cz, [[1.26, 0.0], [0.74, 0.36], [0.0, 0.58]], 4, colWarmWindow, {
        phase: Math.PI / 4,
        groundY: yR + 0.3,
      });
    }

    partNodeMap.set("azotea_waterproof_parapets", scene.addNode({ name: "azotea_waterproof_parapets", mesh: grp.index }));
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

buildMegablockChapalitaC186();
