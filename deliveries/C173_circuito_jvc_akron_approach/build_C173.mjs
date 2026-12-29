#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: C173 — Circuito JVC & Estadio Akron Approach Promenade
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
const SHARD_ID = "C173";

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

function buildCircuitoJvcC173() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C173_Circuito_JVC_Akron_Approach");

  // Warm Zero-Blue OLED PBR Material Library
  const matRoad = scene.addMaterial("Adoquin_Asfalto_JVC", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matBanqueta = scene.addMaterial("Banqueta_Concreto_JVC", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Cantera_Travertino_JVC", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matTerracotta = scene.addMaterial("Terracota_Ladrillo_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matMetal = scene.addMaterial("Bronce_Acero_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Templado_Calido", {
    baseColorFactor: [0.92, 0.85, 0.74, 0.66],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Follaje_JVC", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Luminarias_Ambar_JVC", {
    baseColorFactor: [1.0, 0.87, 0.55, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Strict Zero-Blue Linear Palette (every color R >= B or warm neutral/jade!)
  const colAsphalt = hexToLinear("#2A2725");
  const colCobbleA = hexToLinear("#5C483E");
  const colCobbleB = hexToLinear("#72594C");
  const colLaneWhite = hexToLinear("#F3EDE2");
  const colTrafficAmber = hexToLinear("#F0A830");
  const colOrange = hexToLinear("#FF6B00");
  const colBanqueta = hexToLinear("#E6DAC8");
  const colCurb = hexToLinear("#F0E7DA");
  const colCanteraRosa = hexToLinear("#D9A585");
  const colCanteraDorado = hexToLinear("#DFC196");
  const colTravertine = hexToLinear("#F0E6D6");
  const colAkronWhite = hexToLinear("#F5F1EA");
  const colTerraWall = hexToLinear("#BA5B3B");
  const colBrick = hexToLinear("#9A472C");
  const colOchre = hexToLinear("#D8914E");
  const colWalnut = hexToLinear("#5C3923");
  const colBronze = hexToLinear("#322A25");
  const colBrass = hexToLinear("#CA9749");
  const colSilverWarm = hexToLinear("#D6CFC5");
  const colGlassTint = hexToLinear("#5B4A3A");
  const colWarmWindow = hexToLinear("#FFB74D");
  const colAzoteaWhite = hexToLinear("#EFECE4");
  const colAzoteaRed = hexToLinear("#AE4E33");
  const colTinacoBlack = hexToLinear("#201E1C");
  const colTinacoSand = hexToLinear("#D7C29E");
  const colTrunk = hexToLinear("#4D3525");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#47815A");
  // Warm sunlit Jacaranda orchid-magenta (R=174 > B=128 & R=198 > B=144 — 100% Zero-Blue compliant!)
  const colJacarandaDeep = hexToLinear("#AE5080");
  const colJacarandaBright = hexToLinear("#C66690");
  const colAgave = hexToLinear("#3F7356");

  const partNodeMap = new Map();

  // =========================================================================
  // 1. road_cobble_asphalt — Hybrid Porphyry Adoquin Cobblestone & Asphalt Avenue (minY = 0.000m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("road_cobble_asphalt");
    const mbRoad = grp.addPrimitive(matRoad, "jvc_cobble_asphalt_grid");
    const mbMark = grp.addPrimitive(matBanqueta, "jvc_crosswalks_median");
    const mbMetal = grp.addPrimitive(matMetal, "jvc_akron_masts_drains");
    const mbGlow = grp.addPrimitive(matGlow, "jvc_avenue_leds");

    // Front (+Z) Circuito JVC ceremonial boulevard: X in [-28, 28], Z in [14.15, 22.00]
    addHorizontalReliefGrid(mbRoad, -28.0, 28.0, 14.15, 22.00, 112, 26, (x, z, u, v) => {
      const isEdgeBorder = (u === 0 || u === 1 || v === 0 || v === 1);
      const isCobbleBand = (z < 15.85) || (z > 19.35 && z < 20.55) || (Math.abs(x) < 2.25);
      const crown = Math.sin(Math.PI * clamp((z - 14.15) / 6.4, 0, 1)) * 0.030;
      if (isCobbleBand) {
        const cx = Math.sin(x * 13.5);
        const cz = Math.sin(z * 13.5);
        const bump = Math.max(0, cx * cz) * 0.009;
        const y = isEdgeBorder ? 0.0 : Math.max(0.0, crown + bump);
        const checker = ((Math.floor(x * 2.2) + Math.floor(z * 2.2)) & 1) === 0;
        return { y, color: checker ? colCobbleA : colCobbleB, ao: 0.98 };
      }
      const y = isEdgeBorder ? 0.0 : Math.max(0.0, crown);
      return { y, color: colAsphalt, ao: 1.0 };
    }, { groundY: 0.0, aoStrength: 0.18 });

    // Rear (-Z) service lane & side-street cobble aprons
    addHorizontalReliefGrid(mbRoad, -28.0, 28.0, -14.20, -12.15, 64, 8, (x, z, u, v) => {
      const y = (v === 0 || v === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.018;
      return { y, color: colAsphalt, ao: 0.96 };
    }, { groundY: 0.0, aoStrength: 0.18 });

    for (const [xA, xB] of [[-28.0, -26.15], [26.15, 28.0]]) {
      addHorizontalReliefGrid(mbRoad, xA, xB, -12.20, 14.20, 8, 42, (x, z, u, v) => {
        const bump = Math.max(0, Math.sin(x * 12.0) * Math.sin(z * 12.0)) * 0.007;
        const y = (u === 0 || u === 1) ? 0.0 : 0.012 + bump;
        return { y, color: colCobbleA, ao: 0.98 };
      }, { groundY: 0.0, aoStrength: 0.18 });
    }

    // Zebra crosswalk stripes at West (-24.4), Central Akron Axis (-5.8), and East (+24.4)
    for (const cxw of [-24.4, -5.8, 24.4]) {
      for (let k = 0; k < 7; k++) {
        mbMark.addBox(cxw, 0.032, 14.65 + k * 0.78, 2.35, 0.014, 0.40, colLaneWhite, {
          skipBottom: true,
          groundY: 0.0,
        });
      }
    }
    for (let x = -21.0; x <= 21.0; x += 3.5) {
      if (Math.abs(x - (-5.8)) < 2.2) continue;
      mbMark.addBox(x, 0.034, 17.60, 1.85, 0.012, 0.15, colTrafficAmber, { skipBottom: true, groundY: 0.0 });
    }

    // 6 Curbside storm-drain grates along Circuito JVC gutter (Z = 14.35)
    for (const gx of [-18.0, -9.5, -2.2, 2.2, 9.5, 18.0]) {
      mbMetal.addBox(gx, 0.014, 14.36, 0.90, 0.022, 0.42, colBronze, { skipBottom: true, groundY: 0.0 });
      for (let b = -3; b <= 3; b++) {
        mbMetal.addBox(gx + b * 0.11, 0.026, 14.36, 0.032, 0.008, 0.36, colSilverWarm, { skipBottom: true, groundY: 0.0 });
      }
    }

    // Sculpted Circuito JVC approach median esplanade (Z in [20.55, 21.95], X in [-25.5, 25.5])
    addHorizontalReliefGrid(mbMark, -25.5, 25.5, 20.55, 21.95, 56, 6, (x, z, u, v) => {
      const edge = Math.min(u * 26, (1 - u) * 26, v * 3.5, (1 - v) * 3.5, 1.0);
      const y = 0.01 + 0.17 * clamp(edge, 0, 1);
      const isCurb = v <= 0.18 || v >= 0.82 || u <= 0.025 || u >= 0.975;
      return { y, color: isCurb ? colAkronWhite : colJade, ao: 1.0 };
    }, { groundY: 0.0 });

    // 6 Tapered Akron-inspired white & bronze twin-wing LED streetlamp masts along median
    for (let i = 0; i < 6; i++) {
      const lx = -21.0 + i * 8.4;
      const lz = 21.25;
      // Volcano-berm inspired conical base plinth!
      mbMark.addLathe(lx, 0.17, lz, [
        [0.44, 0.00], [0.34, 0.16], [0.22, 0.36], [0.16, 0.52],
      ], 14, colAkronWhite, { groundY: 0.17 });
      mbMetal.addCylinder(lx, 0.68, lz, 0.11, 0.07, 5.80, 12, colSilverWarm, { rings: 3, groundY: 0.17 });
      for (const sz of [-1, 1]) {
        mbMetal.addTube([
          [lx, 6.32, lz],
          [lx, 6.66, lz + sz * 0.72],
          [lx, 6.82, lz + sz * 1.48],
        ], 0.038, 8, colSilverWarm, { groundY: 6.0 });
        mbMetal.addBox(lx, 6.83, lz + sz * 1.56, 0.30, 0.08, 0.54, colBronze, { groundY: 6.0 });
        mbGlow.addBox(lx, 6.77, lz + sz * 1.56, 0.24, 0.04, 0.46, colWarmWindow, { aoStrength: 0.03, groundY: 6.0 });
      }
    }

    partNodeMap.set("road_cobble_asphalt", scene.addNode({ name: "road_cobble_asphalt", mesh: grp.index }));
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Raised 0.16m Banquetas, Beveled Curbs, ADA Ramps & Cocheras
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curbs");
    const mbConc = grp.addPrimitive(matBanqueta, "jvc_banqueta_016m_slabs");
    const mbTactile = grp.addPrimitive(matGlow, "jvc_tactile_domes");
    const mbBronze = grp.addPrimitive(matMetal, "jvc_bollards_benches");

    const evalSidewalkY = (x, z, curbDist) => {
      if (curbDist <= 0.0) return 0.0;
      let h = curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160;

      // 3 ADA wheelchair curb-cut ramps: West corner (-24.4, 13.5), Central crosswalk (-5.8, 13.5), East corner (+24.4, 13.5)
      for (const [rx, rz] of [[-24.4, 13.5], [-5.8, 13.6], [24.4, 13.5]]) {
        const d = Math.hypot((x - rx) * 0.85, (z - rz) * 0.90);
        if (d < 1.50) {
          h = Math.min(h, 0.160 * clamp((d - 0.34) / 1.16, 0.04, 1.0));
        }
      }

      // 2 Recessed sloped vehicular cocheras on +Z at X = -20.5 and X = +20.5 (Z = 14.2 -> 10.0)
      for (const cxCoch of [-20.5, 20.5]) {
        const dx = Math.abs(x - cxCoch);
        if (z >= 10.0 && dx < 2.25) {
          const acrossZ = clamp((14.2 - z) / 3.4, 0.04, 1.0);
          const wing = dx > 1.55 ? (dx - 1.55) / 0.70 : 0.0;
          h = Math.min(h, 0.160 * clamp(Math.max(acrossZ, wing), 0.04, 1.0));
        }
      }

      // Expansion joint grooves every 1.25m
      const gx = Math.abs(((x % 1.25) + 1.25) % 1.25 - 0.625);
      const gz = Math.abs(((z % 1.25) + 1.25) % 1.25 - 0.625);
      if (h > 0.145 && (gx > 0.585 || gz > 0.585)) {
        h -= 0.004;
      }
      return h;
    };

    // Main +Z Circuito JVC promenade banqueta: X in [-26.2, 26.2], Z in [10.0, 14.2]
    addHorizontalReliefGrid(mbConc, -26.2, 26.2, 10.0, 14.2, 116, 16, (x, z) => {
      const curbDist = Math.min(26.2 - Math.abs(x), 14.2 - z);
      const y = evalSidewalkY(x, z, curbDist);
      let col = colBanqueta;
      if (curbDist < 0.24) col = colCurb;
      else if (Math.abs(x) < 1.45) col = colTravertine; // Ceremonial runner leading to entrance_main (0, 10)!
      else if (Math.abs(z - 12.05) < 0.32) col = colCanteraRosa;
      return { y, color: col, ao: 1.0 };
    }, { groundY: 0.0 });

    // Side & rear banquetas wrapping the 5-building row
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
    for (const [rx, rz] of [[-24.4, 13.75], [-5.8, 13.80], [24.4, 13.75]]) {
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

    // 4 Sculpted cantera & parota wood promenade benches along Z = 11.45 (clear of X=0 entrance!)
    for (const bx of [-13.6, -7.8, 7.8, 13.6]) {
      const bz = 11.45;
      mbConc.addBox(bx - 0.62, 0.36, bz, 0.24, 0.40, 0.48, colCanteraRosa, { groundY: 0.16 });
      mbConc.addBox(bx + 0.62, 0.36, bz, 0.24, 0.40, 0.48, colCanteraRosa, { groundY: 0.16 });
      for (let s = 0; s < 4; s++) {
        mbBronze.addBox(bx, 0.58, bz - 0.16 + s * 0.11, 1.72, 0.038, 0.085, colWalnut, { groundY: 0.16 });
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
  //    100% OPEN walkthrough X in [-1.30, +1.30], Y in [0.16, 3.36]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbStone = grp.addPrimitive(matCantera, "jvc_portal_cantera");
    const mbCanopy = grp.addPrimitive(matMetal, "jvc_akron_canopy_frames");
    const mbGlass = grp.addPrimitive(matGlass, "jvc_portal_open_doors");
    const mbGlow = grp.addPrimitive(matGlow, "jvc_portal_oled_cove");

    const ex = 0.0;
    const ez = 10.0;

    // Flush travertine & brass threshold strip at Y = 0.162m
    mbStone.addBox(ex, 0.163, ez, 2.76, 0.008, 0.68, colTravertine, { skipBottom: true, groundY: 0.16 });
    mbCanopy.addBox(ex, 0.168, ez + 0.20, 2.58, 0.006, 0.08, colBrass, { skipBottom: true, groundY: 0.16 });

    // Twin fluted cantera dorado columns OUTSIDE [-1.30, +1.30] (at X = +-1.66)
    for (const sx of [-1, 1]) {
      const px = sx * 1.66;
      mbStone.addLathe(px, 0.16, ez + 0.24, [
        [0.35, 0.00], [0.35, 0.24], [0.29, 0.30], [0.26, 0.44], [0.22, 0.50],
      ], 16, colCanteraRosa, { groundY: 0.16 });
      mbStone.addCylinder(px, 0.66, ez + 0.24, 0.22, 0.195, 2.50, 16, colCanteraDorado, {
        flutes: 14,
        fluteDepth: 0.09,
        rings: 4,
        entasis: 0.012,
        groundY: 0.16,
      });
      mbStone.addLathe(px, 3.16, ez + 0.24, [
        [0.195, 0.00], [0.25, 0.10], [0.30, 0.22], [0.34, 0.30], [0.34, 0.38],
      ], 16, colCanteraRosa, { groundY: 3.1 });

      // Full-depth travertine jamb liner at X = +-1.38 (leaves 2.62m > 2.60m clear portal!)
      mbStone.addBox(sx * 1.38, 1.82, ez - 0.16, 0.14, 3.32, 0.78, colTravertine, { groundY: 0.16 });
    }

    // Lintel & cornice entablature strictly ABOVE Y = 3.46m (clear height = 3.30m > 3.20m!)
    mbStone.addBox(ex, 3.66, ez + 0.08, 4.02, 0.40, 0.88, colCanteraRosa, { groundY: 3.4 });
    mbStone.addCorniceProfile(ex, 3.84, ez + 0.48, 4.24, 0.38, null, colTravertine, { height: 0.34, groundY: 3.5 });

    // Sweeping Estadio-Akron-inspired curved white & bronze wing canopy (Z = 10.05 -> 12.25, Y = 3.56..3.96)
    addHorizontalReliefGrid(mbStone, -2.10, 2.10, ez + 0.06, ez + 2.22, 20, 10, (x, z, u, v) => {
      const archLift = Math.cos((u - 0.5) * Math.PI) * 0.26 * (0.4 + 0.6 * v);
      return { y: 3.58 + archLift, color: colAkronWhite, ao: 1.0 };
    }, { groundY: 3.5 });
    addHorizontalReliefGrid(mbStone, -2.10, 2.10, ez + 0.06, ez + 2.22, 20, 10, (x, z, u, v) => {
      const archLift = Math.cos((u - 0.5) * Math.PI) * 0.26 * (0.4 + 0.6 * v);
      return { y: 3.50 + archLift, color: colTravertine, ao: 0.92 };
    }, { flipDown: true, groundY: 3.5 });

    // Diagonal tension rods & glowing warm OLED soffit ribs under canopy
    for (const sx of [-1, 1]) {
      mbCanopy.addTube([
        [sx * 1.82, 3.64, ez + 2.02],
        [sx * 1.82, 4.92, ez + 0.08],
      ], 0.024, 8, colBrass, { groundY: 3.6 });
    }
    for (const rx of [-1.2, -0.4, 0.4, 1.2]) {
      mbGlow.addBox(rx, 3.58, ez + 1.15, 0.08, 0.03, 1.80, colWarmWindow, { aoStrength: 0.03, groundY: 3.5 });
    }
    mbGlow.addBox(ex, 3.74, ez + 2.23, 2.60, 0.08, 0.03, colOrange, { aoStrength: 0.03, groundY: 3.6 });

    // Inward-swung 90-degree OPEN frameless glass double doors (tucked at X = +-1.29, Z = 9.92 -> 8.72)
    // Center 2.50m..2.60m passage is 100% open air!
    for (const sx of [-1, 1]) {
      const dx = sx * 1.29;
      mbGlass.addBox(dx, 1.74, ez - 0.60, 0.035, 3.06, 1.16, colGlassTint, { groundY: 0.16 });
      mbCanopy.addBox(dx, 0.23, ez - 0.60, 0.055, 0.12, 1.18, colBrass, { groundY: 0.16 });
      mbCanopy.addBox(dx, 3.24, ez - 0.60, 0.055, 0.10, 1.18, colBrass, { groundY: 3.0 });
      mbCanopy.addTube([[dx - sx * 0.035, 1.12, ez - 1.02], [dx - sx * 0.035, 2.16, ez - 1.02]], 0.016, 8, colBrass, {
        groundY: 1.0,
      });
    }

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. facade_buildings_row — 5 Multi-Volume Ciudad Granja / JVC Buildings at Z = +10.00m
  //    Includes 5.6m-deep (>= 5.0m) Furnished Hollow Ground-Floor Lobby behind (0.0, 10.0)!
  // =========================================================================
  const rowBuildings = [
    { name: "B1_West_Gastropub", x0: -24.5, x1: -15.0, z0: -10.5, z1: 10.0, topY: 12.4, wallCol: colTerraWall, trimCol: colTravertine, whiteRoof: false },
    { name: "B2_Travertine_Suites", x0: -15.0, x1: -5.5, z0: -10.5, z1: 10.0, topY: 15.2, wallCol: colTravertine, trimCol: colCanteraRosa, whiteRoof: true },
    { name: "B3_Flagship_JVC_Pavilion", x0: -5.5, x1: 5.5, z0: -10.5, z1: 10.0, topY: 16.4, wallCol: colCanteraDorado, trimCol: colTravertine, whiteRoof: true },
    { name: "B4_Cantera_Design_Studios", x0: 5.5, x1: 15.0, z0: -10.5, z1: 10.0, topY: 13.2, wallCol: colCanteraRosa, trimCol: colTravertine, whiteRoof: false },
    { name: "B5_Akron_Panorama_Tower", x0: 15.0, x1: 24.5, z0: -10.5, z1: 10.0, topY: 15.6, wallCol: colAkronWhite, trimCol: colOchre, whiteRoof: true },
  ];

  {
    const grp = scene.createMeshGroup("facade_buildings_row");
    const mbFront = grp.addPrimitive(matCantera, "jvc_front_facades_relief");
    const mbRearFlank = grp.addPrimitive(matTerracotta, "jvc_rear_and_flank_facades");
    const mbFoyer = grp.addPrimitive(matCantera, "jvc_hollow_lobby_56m");
    const mbMetal = grp.addPrimitive(matMetal, "jvc_balconies_railings");
    const mbGlass = grp.addPrimitive(matGlass, "jvc_storefront_windows");
    const mbGlow = grp.addPrimitive(matGlow, "jvc_interior_lights");

    const makeFacadeEval = (baseCol, trimCol, bayPitch = 2.50, floorPitch = 3.05) => (s, y) => {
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
        const glow = 0.78 + 0.22 * Math.sin(s * 0.8 + y * 1.15);
        return { relief: -0.18, color: mixRgba(colGlassTint, colWarmWindow, glow > 0.80 ? 0.66 : 0.24), ao: 0.96 };
      }
      if (isSill) return { relief: 0.11, color: trimCol, ao: 1.02 };
      if (isBand) return { relief: 0.08, color: trimCol, ao: 1.0 };
      if (isPilaster) {
        return { relief: 0.07 + Math.sin(bayFrac * Math.PI * 16.0) * 0.018, color: trimCol, ao: 0.98 };
      }
      const course = Math.abs(((y % 0.42) + 0.42) % 0.42 - 0.21) > 0.175 ? -0.015 : 0.0;
      return { relief: 0.02 + course, color: baseCol, ao: 0.97 };
    };

    // ----- A) FURNISHED HOLLOW GROUND-FLOOR FOYER BEHIND entrance_main (0.0, 10.0) -----
    // Footprint: X in [-4.2, +4.2], Z in [+4.4, +10.0] (depth = 5.6m >= 5.0m!), Y in [0.16, 3.92]
    addHorizontalReliefGrid(mbFoyer, -4.2, 4.2, 4.4, 10.0, 22, 16, (x, z) => {
      const tx = Math.abs(((x % 0.70) + 0.70) % 0.70 - 0.35);
      const tz = Math.abs(((z % 0.70) + 0.70) % 0.70 - 0.35);
      const groove = (tx > 0.31 || tz > 0.31) ? -0.003 : 0.0;
      const checker = ((Math.floor(x / 0.70) + Math.floor(z / 0.70)) & 1) === 0;
      return { y: 0.162 + groove, color: checker ? colTravertine : colCanteraDorado, ao: 0.95 };
    }, { groundY: 0.16 });

    // Coffered foyer ceiling at Y = 3.90m (high above Y = 3.36m portal!)
    addHorizontalReliefGrid(mbFoyer, -4.2, 4.2, 4.4, 10.0, 16, 12, (x, z) => {
      const cx = Math.abs(((x % 2.1) + 2.1) % 2.1 - 1.05);
      const cz = Math.abs(((z % 1.85) + 1.85) % 1.85 - 0.925);
      const recess = (cx < 0.76 && cz < 0.64) ? 0.12 : 0.0;
      return { y: 3.88 + recess, color: recess > 0 ? colAkronWhite : colCanteraDorado, ao: 0.92 };
    }, { flipDown: true, groundY: 3.6 });

    // Foyer rear wall (Z = 4.42) & side walls (X = -4.18, X = +4.18)
    addVerticalFacadeRelief(mbFoyer, "+Z", 4.42, -4.2, 4.2, 0.16, 3.90, 26, 10, (x, y) => {
      const slat = Math.sin(x * 24.0) * 0.022;
      const mural = Math.abs(x) < 1.35 && y > 1.2 && y < 3.1;
      return {
        relief: mural ? 0.06 : 0.02 + Math.max(0, slat),
        color: mural ? colCanteraRosa : (slat > 0 ? colWalnut : colTravertine),
        ao: 0.90,
      };
    }, { groundY: 0.16 });
    addVerticalFacadeRelief(mbFoyer, "+X", -4.18, 4.4, 9.95, 0.16, 3.90, 16, 8, (z) => ({
      relief: 0.02 + Math.max(0, Math.sin(z * 18.0) * 0.018),
      color: colCanteraDorado,
      ao: 0.88,
    }), { groundY: 0.16 });
    addVerticalFacadeRelief(mbFoyer, "-X", 4.18, 4.4, 9.95, 0.16, 3.90, 16, 8, (z) => ({
      relief: 0.02 + Math.max(0, Math.sin(z * 18.0) * 0.018),
      color: colCanteraDorado,
      ao: 0.88,
    }), { groundY: 0.16 });

    // Foyer furniture placed OUTSIDE [-1.35, +1.35] center walkthrough corridor!
    // Left concierge counter (X = -2.85, Z = 6.6)
    mbFoyer.addBox(-2.85, 0.68, 6.60, 0.88, 1.04, 2.35, colWalnut, { groundY: 0.16 });
    mbFoyer.addBox(-2.85, 1.23, 6.60, 1.00, 0.06, 2.46, colTravertine, { groundY: 1.0 });
    mbGlow.addBox(-2.39, 0.28, 6.60, 0.03, 0.08, 2.20, colWarmWindow, { aoStrength: 0.04 });
    // Right lounge sofa + marble table + display pedestal (X = +2.85, Z = 7.0)
    mbRearFlank.addBox(3.35, 0.44, 7.00, 0.78, 0.42, 2.30, colTerraWall, { groundY: 0.16 });
    mbRearFlank.addBox(3.68, 0.82, 7.00, 0.20, 0.56, 2.30, colBrick, { groundY: 0.16 });
    mbFoyer.addCylinder(2.42, 0.16, 7.00, 0.18, 0.14, 0.38, 14, colBrass, { groundY: 0.16 });
    mbFoyer.addCylinder(2.42, 0.54, 7.00, 0.50, 0.50, 0.05, 18, colTravertine, { groundY: 0.5 });
    // Backlit Akron volcano relief mural plaque flush on rear wall (Z = 4.47, 5.53m deep!) + brass elevator doors at X = +2.75
    mbMetal.addBox(0.0, 2.10, 4.45, 1.54, 1.28, 0.04, colBrass, { groundY: 1.5 });
    mbGlow.addBox(0.0, 2.10, 4.47, 1.40, 1.14, 0.04, colWarmWindow, { aoStrength: 0.04, groundY: 1.5 });
    for (const exOff of [-0.44, 0.44]) {
      mbMetal.addBox(2.75 + exOff, 1.34, 4.48, 0.82, 2.32, 0.05, colBrass, { groundY: 0.16 });
    }
    // 6 High-clearance pendant ring chandeliers (bottom at Y = 3.50m > 3.36m portal height!)
    for (const px of [-2.6, 0.0, 2.6]) {
      for (const pz of [5.8, 8.2]) {
        mbMetal.addCylinder(px, 3.56, pz, 0.02, 0.02, 0.34, 8, colBrass, { groundY: 3.5 });
        mbMetal.addRing(px, 3.54, pz, 0.28, 0.33, 0.05, 16, colBrass, { groundY: 3.5 });
        mbGlow.addSphere(px, 3.56, pz, 0.12, 0.10, 0.12, 8, 12, colWarmWindow, { aoStrength: 0.03 });
      }
    }

    // ----- B) +Z GROUND-FLOOR FACADE AT EXACT Z = +10.00m -----
    // Split cleanly around X in [-1.42, +1.42] so entrance_main (0.0, 10.0) has ZERO blocking polygons!
    const buildGroundSegmentZ10 = (xA, xB, wallCol, trimCol, cocheraX = null) => {
      const cols = Math.max(10, Math.round((xB - xA) * 3.6));
      addVerticalFacadeRelief(mbFront, "+Z", 10.0, xA, xB, 0.16, 4.00, cols, 12, (x, y) => {
        if (cocheraX !== null && Math.abs(x - cocheraX) < 1.75 && y < 2.95) {
          const slat = Math.sin(y * 36.0) * 0.025;
          return { relief: -0.36 + slat, color: colWalnut, ao: 0.78 };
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

    buildGroundSegmentZ10(-24.50, -15.00, colTerraWall, colTravertine, -20.5);
    buildGroundSegmentZ10(-15.00, -5.50, colTravertine, colCanteraRosa, null);
    buildGroundSegmentZ10(-5.50, -1.42, colCanteraDorado, colTravertine, null);
    // [OPEN PORTAL: X in [-1.42, +1.42], Y in [0.16, 3.46] — 100% OPEN!]
    addVerticalFacadeRelief(mbFront, "+Z", 10.0, -1.42, 1.42, 3.46, 4.00, 10, 3, () => ({
      relief: 0.03,
      color: colCanteraRosa,
      ao: 0.98,
    }), { groundY: 3.4 });
    buildGroundSegmentZ10(1.42, 5.50, colCanteraDorado, colTravertine, null);
    buildGroundSegmentZ10(5.50, 15.00, colCanteraRosa, colTravertine, null);
    buildGroundSegmentZ10(15.00, 24.50, colAkronWhite, colOchre, 20.5);

    // Colonial-contemporary ground arcade on Building 4 (X in [6.0, 14.5], Z = 10.18)
    mbRearFlank.addArcadeRow(10.25, 0.16, 10.18, 3, 2.75, 3.72, 0.36, 0.46, colCanteraRosa, {
      segs: 12,
      groundY: 0.16,
    });

    // Ground storefront glass sheets (strictly clear of [-1.45, +1.45]!)
    for (const [gx0, gx1] of [[-14.2, -6.3], [-4.8, -2.0], [2.0, 4.8], [15.6, 18.2]]) {
      mbGlass.addBox((gx0 + gx1) * 0.5, 2.02, 9.93, gx1 - gx0, 2.52, 0.03, colGlassTint, { groundY: 0.7 });
    }

    // ----- C) UPPER STORIES ON +Z (Z = +10.0m), -Z (Z = -10.5m), & FLANK WALLS (-X/-24.5, +X/+24.5) -----
    for (const b of rowBuildings) {
      const spanX = b.x1 - b.x0;
      const cols = Math.round(spanX * 4.4);
      const rowsFront = Math.round((b.topY - 4.0) * 3.8);
      const rowsRear = Math.round((b.topY - 0.16) * 3.5);

      addVerticalFacadeRelief(
        mbFront, "+Z", 10.0, b.x0, b.x1, 4.0, b.topY, cols, rowsFront,
        makeFacadeEval(b.wallCol, b.trimCol, 2.38, 3.05),
        { groundY: 0.16 }
      );
      addVerticalFacadeRelief(
        mbRearFlank, "-Z", -10.5, b.x0, b.x1, 0.16, b.topY, cols, rowsRear,
        makeFacadeEval(b.wallCol, b.trimCol, 2.45, 3.08),
        { groundY: 0.16 }
      );

      // Mitered classical roofline cornice around each building volume
      mbRearFlank.addCorniceProfile(
        (b.x0 + b.x1) * 0.5,
        b.topY - 0.40,
        -0.25,
        spanX,
        0.34,
        null,
        b.trimCol,
        { wrapRect: [spanX, 20.5], height: 0.40, groundY: b.topY - 1.0 }
      );
    }

    // West (-X = -24.5) & East (+X = +24.5) end elevations
    addVerticalFacadeRelief(
      mbRearFlank, "-X", -24.5, -10.5, 10.0, 0.16, 12.4, 62, 42,
      makeFacadeEval(colTerraWall, colTravertine, 2.55, 3.05),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbRearFlank, "+X", 24.5, -10.5, 10.0, 0.16, 15.6, 62, 50,
      makeFacadeEval(colAkronWhite, colOchre, 2.55, 3.08),
      { groundY: 0.16 }
    );

    // Step-up party walls between variable-height row volumes
    mbRearFlank.addBox(-15.0, 13.8, -0.25, 0.36, 2.85, 20.4, colTravertine, { groundY: 12.3 });
    mbRearFlank.addBox(-5.5, 15.8, -0.25, 0.36, 1.25, 20.4, colCanteraDorado, { groundY: 15.1 });
    mbRearFlank.addBox(5.5, 14.8, -0.25, 0.36, 3.25, 20.4, colCanteraDorado, { groundY: 13.1 });
    mbRearFlank.addBox(15.0, 14.4, -0.25, 0.36, 2.45, 20.4, colAkronWhite, { groundY: 13.1 });

    // ----- D) 22 Cantilevered Upper-Story Balconies across +Z, -Z, -X, +X -----
    const addPromenadeBalcony = (bx, by, bz, side, widthSpan) => {
      const depth = 0.90;
      const isZ = side === "+Z" || side === "-Z";
      const dir = (side === "+Z" || side === "+X") ? 1 : -1;
      const cx = isZ ? bx : bx + dir * (depth * 0.5);
      const cz = isZ ? bz + dir * (depth * 0.5) : bz;

      mbRearFlank.addBox(cx, by, cz, isZ ? widthSpan : depth, 0.16, isZ ? depth : widthSpan, colTravertine, {
        groundY: by - 0.5,
      });
      for (const bOff of [-widthSpan * 0.36, widthSpan * 0.36]) {
        const kx = isZ ? bx + bOff : bx + dir * 0.32;
        const kz = isZ ? bz + dir * 0.32 : bz + bOff;
        mbRearFlank.addBox(kx, by - 0.20, kz, isZ ? 0.18 : 0.60, 0.26, isZ ? 0.60 : 0.18, colCanteraRosa, {
          groundY: by - 0.5,
        });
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
      addPromenadeBalcony(bx, 7.1, 10.0, "+Z", bx === 0.0 ? 3.40 : 2.35);
      addPromenadeBalcony(bx, 10.2, 10.0, "+Z", bx === 0.0 ? 3.40 : 2.35);
    }
    for (const bx of [-10.2, 0.0, 19.8]) {
      addPromenadeBalcony(bx, 13.3, 10.0, "+Z", 2.35);
    }
    for (const bx of [-19.5, -10.0, 0.0, 10.0, 19.5]) {
      addPromenadeBalcony(bx, 7.1, -10.5, "-Z", 2.35);
    }
    for (const bz of [-4.5, 4.5]) {
      addPromenadeBalcony(-24.5, 7.1, bz, "-X", 2.30);
      addPromenadeBalcony(24.5, 7.1, bz, "+X", 2.30);
    }

    partNodeMap.set("facade_buildings_row", scene.addNode({ name: "facade_buildings_row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_rooftops — Waterproof Decks, Parapets, Tinacos, Solar, HVAC & Skylights
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const mbDeck = grp.addPrimitive(matTerracotta, "jvc_azotea_membranes");
    const mbParapet = grp.addPrimitive(matCantera, "jvc_parapets_bulkheads");
    const mbEquip = grp.addPrimitive(matMetal, "jvc_tinacos_solar_hvac");
    const mbDome = grp.addPrimitive(matGlass, "jvc_skylight_domes");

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

      // Parapets + coping stones
      const pH = 1.02;
      const pT = 0.30;
      mbParapet.addBox(cx, yR + pH * 0.5, b.z1 - pT * 0.5, wx, pH, pT, b.wallCol, { groundY: yR });
      mbParapet.addBox(cx, yR + pH * 0.5, b.z0 + pT * 0.5, wx, pH, pT, b.wallCol, { groundY: yR });
      mbParapet.addBox(b.x0 + pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, b.wallCol, { groundY: yR });
      mbParapet.addBox(b.x1 - pT * 0.5, yR + pH * 0.5, cz, pT, pH, dz - pT * 2, b.wallCol, { groundY: yR });
      mbParapet.addBox(cx, yR + pH + 0.04, b.z1 - pT * 0.5, wx + 0.06, 0.08, pT + 0.08, b.trimCol, { groundY: yR + pH });
      mbParapet.addBox(cx, yR + pH + 0.04, b.z0 + pT * 0.5, wx + 0.06, 0.08, pT + 0.08, b.trimCol, { groundY: yR + pH });

      // Stair bulkhead + Ribbed Rotoplas Tinaco + Solar Water Heater
      mbParapet.addBox(cx - 1.5, yR + 1.20, -5.2, 2.7, 2.40, 2.5, colTravertine, { groundY: yR });
      mbDeck.addBox(cx + 1.8, yR + 0.32, -5.4, 1.40, 0.64, 1.40, colTerraWall, { groundY: yR });
      mbEquip.addLathe(cx + 1.8, yR + 0.64, -5.4, [
        [0.00, 0.00], [0.54, 0.00], [0.56, 0.18], [0.53, 0.24],
        [0.57, 0.38], [0.53, 0.46], [0.57, 0.64], [0.53, 0.72],
        [0.56, 0.96], [0.44, 1.16], [0.22, 1.24], [0.22, 1.32], [0.00, 1.34],
      ], 18, idx % 2 === 0 ? colTinacoBlack : colTinacoSand, { groundY: yR + 0.64 });

      // Solar water heater tubes
      const sx = cx + 1.6;
      const sz = 1.5;
      mbEquip.addTube([[sx - 0.68, yR + 0.88, sz - 0.5], [sx + 0.68, yR + 0.88, sz - 0.5]], 0.18, 14, colSilverWarm, {
        groundY: yR,
      });
      for (let t = 0; t < 8; t++) {
        const tx = sx - 0.56 + t * 0.16;
        mbEquip.addTube([[tx, yR + 0.80, sz - 0.4], [tx, yR + 0.20, sz + 0.78]], 0.026, 6, colBronze, { groundY: yR });
      }

      // HVAC condenser & skylight domo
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
  // 6. tree_wells_jacaranda — Sculpted Off-Asphalt Tree Wells & Lush Jacarandas!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("tree_wells_jacaranda");
    const mbWell = grp.addPrimitive(matCantera, "jvc_cantera_tree_wells");
    const mbGrate = grp.addPrimitive(matMetal, "jvc_tree_grates");
    const mbJacaranda = grp.addPrimitive(matBotanical, "jvc_jacaranda_canopies");

    const treeSpots = [
      [-16.2, 12.60],
      [-11.0, 12.60],
      [-4.2, 12.60],
      [4.2, 12.60],
      [11.0, 12.60],
      [16.2, 12.60],
      [-25.35, 3.50],
      [25.35, 3.50],
    ];

    for (let i = 0; i < treeSpots.length; i++) {
      const [tx, tz] = treeSpots[i];
      const rWell = i < 6 ? 0.84 : 0.66;

      // Sculpted cantera circular planter well rim resting on 0.16m banqueta
      mbWell.addLathe(tx, 0.158, tz, [
        [rWell * 0.62, 0.02],
        [rWell * 0.88, 0.02],
        [rWell, 0.10],
        [rWell, 0.24],
        [rWell * 0.86, 0.26],
        [rWell * 0.72, 0.24],
        [rWell * 0.72, 0.06],
      ], 16, colCanteraRosa, { groundY: 0.16 });

      // Perforated bronze tree grate collar + fallen warm Jacaranda blossom ring
      mbGrate.addRing(tx, 0.18, tz, 0.28, rWell * 0.71, 0.025, 14, colBronze, { groundY: 0.16 });
      for (let p = 0; p < 6; p++) {
        const pa = (Math.PI * 2 * p) / 6 + i * 0.4;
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

      // Multi-limb Jacaranda tree with warm orchid-magenta blossom domes + jade leaf sub-clusters
      const treeH = (i < 6 ? 7.6 : 6.6) + (i % 3) * 0.55;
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
          seed: 1730 + i * 53,
          trunkSegs: 10,
          canopyLatSegs: 9,
          canopyLonSegs: 12,
          groundY: 0.16,
        }
      );

      // Interleaved jade foliage sub-lobes under the Jacaranda crown for authentic Tapatio spring bloom contrast
      for (let b = 0; b < 3; b++) {
        const ba = i * 1.1 + (Math.PI * 2 * b) / 3;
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

buildCircuitoJvcC173();
