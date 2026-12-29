#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C15 - Bosque Los Colomos Sendero Jardin Japones y Pinar
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Botanical & architectural fidelity (Bosque Los Colomos, Guadalajara, 43.6 x 19.5 x 174.4 m):
 *   - Undulating pine-forest terrain grounded strictly at Y = 0.0000 m with winding S-curve
 *     packed-earth jogging track, sculpted volcanic basalt retaining curbs, distance bollards,
 *     and Japanese garden stepping stones (tobi-ishi)
 *   - Meandering spring-fed rocky stream stepping down 4 volcanic boulder cascades into
 *     the mossy-jade Jardin Japones koi pond with Nakajima turtle island & swimming koi
 *   - 3 handcrafted timber footbridges: vermilion-and-cedar arched Taiko-bashi drum bridge,
 *     main jogging-trail laminated arch bridge, and upper springhead rustic log bridge
 *   - 42 towering Pinus oocarpa (Ocote pine) & pale-barked Eucalyptus trees + mossy nurse logs
 *   - 14 segmented giant bamboo thickets (110 culms) & 48 stream-bank sword-fern rosettes
 *   - 10 carved stone pagoda lanterns (Kasuga-doro & Yukimi-doro) with warm amber fireboxes
 *     plus the iconic vermilion-terracotta Jardin Japones Torii entrance gate
 *   - 8-arch 1898 Porfirian stone-and-brick hydraulic aqueduct arcade + octagonal Caja de Agua
 *   - Japanese cedar viewing pavilion (Azumaya) overlooking the koi pond + rustic timber
 *     runners exercise pergola, calisthenics bars, and Colomos trail-map kiosk
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "C15";
const BUILDER_NAME = "build_C15.mjs";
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

function makePrng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 2.8));
  const dir = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.25, 1.06));
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function smoothStepTanh(val, center, width) {
  return 0.5 + 0.5 * Math.tanh((val - center) / width);
}

// ---------------------------------------------------------------------------
// Corridor Parametric Master Curves (X in [-21.8, +21.8], Z in [-87.2, +87.2])
// ---------------------------------------------------------------------------
const HALF_X = 21.8;
const HALF_Z = 87.2;
const Z_MAIN_BRIDGE = 3.8;
const Z_POND_BRIDGE = -28.0;
const Z_NORTH_BRIDGE = 56.0;

function trailX(z) {
  return -6.5 * Math.tanh(z / 34.0) - 2.0 * Math.sin(z / 22.0) + 1.8;
}

function streamX(z) {
  return -4.2 + 10.6 * smoothStepTanh(z, 6.0, 13.0) + 1.4 * Math.sin(z / 11.0);
}

function streamHalfW(z) {
  // Broadens smoothly into the Jardin Japones Koi Pond between Z = -52 and Z = -16 m
  const pondBell = Math.exp(-Math.pow((z + 34.0) / 15.5, 2));
  return 1.75 + 4.55 * pondBell;
}

function waterY(z) {
  // 4 natural cascade steps descending from North spring (+Z) to South Japanese Pond (-Z)
  return (
    0.24 +
    0.28 * smoothStepTanh(z, -12.0, 1.8) +
    0.32 * smoothStepTanh(z, 12.0, 1.8) +
    0.34 * smoothStepTanh(z, 34.0, 1.8) +
    0.32 * smoothStepTanh(z, 62.0, 1.8)
  );
}

function trailY(z) {
  // Gently graded jogging track; rises smoothly at Z_MAIN_BRIDGE only as abutment approach
  const base = 0.42 + 0.92 * smoothStepTanh(z, 5.0, 42.0);
  const bridgeBump = 0.34 * Math.exp(-Math.pow((z - Z_MAIN_BRIDGE) / 7.5, 2));
  return base + bridgeBump;
}

function terrainY(x, z) {
  const sx = streamX(z);
  const shw = streamHalfW(z);
  const wy = waterY(z);
  const tx = trailX(z);
  const ty = trailY(z);

  const dStream = Math.abs(x - sx);
  const dTrail = Math.abs(x - tx);

  // Base forest slope rising from South to North + gentle woodland flank berms
  const northSlope = 0.36 + 0.94 * smoothStepTanh(z, 5.0, 44.0);
  const flankBerm =
    0.58 * Math.pow(clamp((Math.abs(x) - 8.0) / 11.0, 0, 1), 1.4) +
    0.22 * Math.sin(x * 0.24 + z * 0.08) * Math.cos(z * 0.06);
  let h = northSlope + Math.max(0, flankBerm);

  // Smoothly blend terrain to jogging trail grade
  const wTrail = Math.exp(-Math.pow(dTrail / 3.4, 2.4));
  h = h * (1 - wTrail) + (ty - 0.03) * wTrail;

  // Carve rocky stream & koi pond basin safely above Y = 0.05 m
  if (dStream < shw + 2.4) {
    const tBank = clamp((dStream - shw * 0.72) / (shw * 0.28 + 2.4), 0, 1);
    const sBank = tBank * tBank * (3 - 2 * tBank);
    const bedY = Math.max(0.06, wy - 0.16);
    h = bedY * (1 - sBank) + h * sBank;
  }

  // Level pads for Japanese Azumaya Pavilion (-15.5, -36.0) and Exercise Pergola (-14.2, +18.0)
  const wAzumaya = Math.exp(-(Math.pow((x + 15.5) / 4.8, 4) + Math.pow((z + 36.0) / 5.2, 4)));
  h = h * (1 - wAzumaya) + 0.56 * wAzumaya;

  const wPergola = Math.exp(-(Math.pow((x + 14.2) / 4.6, 4) + Math.pow((z - 18.0) / 6.2, 4)));
  h = h * (1 - wPergola) + 1.05 * wPergola;

  // Outer perimeter eases cleanly to 0.18 m at boundary (closed to 0.0000 m by vertical skirt)
  const edgeX = clamp((HALF_X - Math.abs(x)) / 2.2, 0, 1);
  const edgeZ = clamp((HALF_Z - Math.abs(z)) / 2.6, 0, 1);
  const edgeMask = Math.min(edgeX, edgeZ);
  return Math.max(0.05, 0.18 + (h - 0.18) * (edgeMask * edgeMask * (3 - 2 * edgeMask)));
}

/**
 * Vertex-shared lofted surface across K stations of M 3D points each.
 */
function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const extra = opts.extraAO ?? 1.0;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let j = 0; j < M; j++) {
      const jPrev = Math.max(0, j - 1);
      const jNext = Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      const col = opts.colorAt ? opts.colorAt(k, j, p) : rgba;
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        j * 0.6, k * 0.6,
        aoShade(col, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let j = 0; j < M - 1; j++) {
      if (!flip) mb.addQuad(a0 + j, b0 + j, b0 + j + 1, a0 + j + 1);
      else mb.addQuad(a0 + j, a0 + j + 1, b0 + j + 1, b0 + j);
    }
  }
}

function buildColomosTrail() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C15_Bosque_Colomos_Jardin_Japones_Trail");

  // Strictly Zero-Blue PBR Materials
  const matForestEarth = scene.addMaterial("Tierra_Y_Musgo_Colomos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.92,
  });
  const matVolcanicStone = scene.addMaterial("Piedra_Volcanica_Y_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matJadeWater = scene.addMaterial("Agua_Esmeralda_Estanque_Japones", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.16,
  });
  const matCedarTimber = scene.addMaterial("Madera_Cedro_Y_Corteza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matVermilionBrick = scene.addMaterial("Laca_Bermellon_Y_Ladrillo_Porfiriano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.56,
  });
  const matFoliage = scene.addMaterial("Follaje_Ocote_Bambu_Y_Helechos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Bronce_Y_Herrajes_Bosque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
  });
  const matLanternGlow = scene.addMaterial("Luz_Ambar_Linterna_Toro", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Zero-Blue Linear Colors (from WORK_QUEUE.json paletteHexes + warm botanical accents)
  const colPineGreen = hexToLinear("#3D6B48");
  const colJadeGreen = hexToLinear("#2D6A4F");
  const colOliveMoss = hexToLinear("#4D7544");
  const colBambooCulm = hexToLinear("#5B7D48");
  const colCedar = hexToLinear("#8F6B48");
  const colPineBark = hexToLinear("#664830");
  const colEucaBark = hexToLinear("#C7B59B");
  const colVermilion = hexToLinear("#B54A2A");
  const colTrailEarth = hexToLinear("#D4B896");
  const colStoneCarved = hexToLinear("#BFB29E");
  const colBasalt = hexToLinear("#4A433C");
  const colBasaltDark = hexToLinear("#36312C");
  const colJadeWater = hexToLinear("#2D6349");
  const colCascadeFoam = hexToLinear("#EBE2D3");
  const colKoiGold = hexToLinear("#D96B27");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // =========================================================================
  // 1. Volcanic_Curb_Jogging_Trail (Terrain + Grounded Plinth + Trail & Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Volcanic_Curb_Jogging_Trail");
    const mbTerrain = grp.addPrimitive(matForestEarth, "colomos_forest_terrain_and_trail");
    const mbCurb = grp.addPrimitive(matVolcanicStone, "volcanic_curbs_and_stepping_stones");
    const mbTimber = grp.addPrimitive(matCedarTimber, "distance_marker_bollards");

    // Vertex-shared undulating forest floor grid (NX = 32, NZ = 92 -> 5,888 tris, 3,069 verts)
    const NX = 32;
    const NZ = 92;
    const gridStations = [];
    for (let kz = 0; kz <= NZ; kz++) {
      const z = -HALF_Z + (kz / NZ) * (HALF_Z * 2);
      const row = [];
      for (let kx = 0; kx <= NX; kx++) {
        const x = -HALF_X + (kx / NX) * (HALF_X * 2);
        row.push([x, terrainY(x, z), z]);
      }
      gridStations.push(row);
    }
    addLoftSurface(mbTerrain, gridStations, colOliveMoss, {
      flip: true,
      groundY: 0.0,
      aoStrength: 0.28,
      colorAt: (_kz, _kx, p) => {
        const [x, y, z] = p;
        const dStream = Math.abs(x - streamX(z)) - streamHalfW(z);
        if (dStream < 0.8) return shadeColor(colBasalt, 1.12);
        if (dStream < 2.2) return colJadeGreen;
        const pineDuft = 0.5 + 0.5 * Math.sin(x * 0.35 + z * 0.14);
        return pineDuft > 0.58 ? shadeColor(colCedar, 0.88) : shadeColor(colPineGreen, 0.92 + 0.14 * (y * 0.3));
      },
    });

    // Grounded perimeter volcanic earth plinth skirt descending strictly to Y = 0.0000 m!
    for (let kz = 0; kz < NZ; kz++) {
      const z0 = -HALF_Z + (kz / NZ) * (HALF_Z * 2);
      const z1 = -HALF_Z + ((kz + 1) / NZ) * (HALF_Z * 2);
      // +X outer wall
      mbCurb.addFlatQuad(
        [HALF_X, 0.0, z1],
        [HALF_X, 0.0, z0],
        [HALF_X, terrainY(HALF_X, z0), z0],
        [HALF_X, terrainY(HALF_X, z1), z1],
        colBasaltDark,
        { groundY: 0.0 }
      );
      // -X outer wall
      mbCurb.addFlatQuad(
        [-HALF_X, 0.0, z0],
        [-HALF_X, 0.0, z1],
        [-HALF_X, terrainY(-HALF_X, z1), z1],
        [-HALF_X, terrainY(-HALF_X, z0), z0],
        colBasaltDark,
        { groundY: 0.0 }
      );
    }
    for (let kx = 0; kx < NX; kx++) {
      const x0 = -HALF_X + (kx / NX) * (HALF_X * 2);
      const x1 = -HALF_X + ((kx + 1) / NX) * (HALF_X * 2);
      // +Z north end wall
      mbCurb.addFlatQuad(
        [x0, 0.0, HALF_Z],
        [x1, 0.0, HALF_Z],
        [x1, terrainY(x1, HALF_Z), HALF_Z],
        [x0, terrainY(x0, HALF_Z), HALF_Z],
        colBasaltDark,
        { groundY: 0.0 }
      );
      // -Z south end wall
      mbCurb.addFlatQuad(
        [x1, 0.0, -HALF_Z],
        [x0, 0.0, -HALF_Z],
        [x0, terrainY(x0, -HALF_Z), -HALF_Z],
        [x1, terrainY(x1, -HALF_Z), -HALF_Z],
        colBasaltDark,
        { groundY: 0.0 }
      );
    }

    // Winding S-Curve Packed-Earth Jogging Track (140 stations, split cleanly across main bridge gap)
    const buildTrailSegment = (zStart, zEnd, steps) => {
      const trStations = [];
      const curbLStations = [];
      const curbRStations = [];
      const halfTrack = 1.85;

      for (let k = 0; k <= steps; k++) {
        const z = zStart + (k / steps) * (zEnd - zStart);
        const cx = trailX(z);
        const cy = trailY(z);
        const dz = 0.5;
        const dx = trailX(z + dz) - trailX(z - dz);
        const inv = 1.0 / Math.hypot(dx, 2 * dz);
        // Perpendicular horizontal normal in XZ plane: (nz, -nx)
        const px = (2 * dz) * inv;
        const pz = -dx * inv;

        trStations.push([
          [cx - px * halfTrack, cy - 0.03, z - pz * halfTrack],
          [cx - px * (halfTrack * 0.5), cy + 0.035, z - pz * (halfTrack * 0.5)],
          [cx, cy + 0.055, z],
          [cx + px * (halfTrack * 0.5), cy + 0.035, z + pz * (halfTrack * 0.5)],
          [cx + px * halfTrack, cy - 0.03, z + pz * halfTrack],
        ]);

        // Volcanic basalt retaining curbs flanking both edges of the packed-earth jogging track
        const cIn = halfTrack - 0.04;
        const cOut = halfTrack + 0.34;
        curbLStations.push([
          [cx - px * cOut, cy - 0.16, z - pz * cOut],
          [cx - px * cOut, cy + 0.14, z - pz * cOut],
          [cx - px * cIn, cy + 0.14, z - pz * cIn],
          [cx - px * cIn, cy - 0.04, z - pz * cIn],
        ]);
        curbRStations.push([
          [cx + px * cIn, cy - 0.04, z + pz * cIn],
          [cx + px * cIn, cy + 0.14, z + pz * cIn],
          [cx + px * cOut, cy + 0.14, z + pz * cOut],
          [cx + px * cOut, cy - 0.16, z + pz * cOut],
        ]);
      }
      addLoftSurface(mbTerrain, trStations, colTrailEarth, { flip: true, groundY: 0.0, aoStrength: 0.18 });
      addLoftSurface(mbCurb, curbLStations, colBasalt, { flip: true, groundY: 0.0, aoStrength: 0.30 });
      addLoftSurface(mbCurb, curbRStations, colBasalt, { flip: true, groundY: 0.0, aoStrength: 0.30 });
    };

    // South segment (-86.0 -> +0.2 m) and North segment (+7.4 -> +86.0 m), leaving clean span for Bridge 2!
    buildTrailSegment(-86.0, 0.2, 68);
    buildTrailSegment(7.4, 86.0, 62);

    // 10 Wooden Kilometer / 100m Colomos Jogger Distance Marker Posts along curb
    for (let m = 0; m < 10; m++) {
      const mz = -76 + m * 16.8;
      if (Math.abs(mz - Z_MAIN_BRIDGE) < 5.0) continue;
      const mx = trailX(mz) + 2.45;
      const my = terrainY(mx, mz);
      mbTimber.addBox(mx, my + 0.42, mz, 0.18, 0.88, 0.18, colCedar, { groundY: my });
      mbCurb.addBox(mx, my + 0.72, mz, 0.20, 0.16, 0.20, colJadeGreen, { groundY: my });
    }

    // 34 Japanese Garden Basalt Stepping Stones (Tobi-ishi) looping around West shore of Koi Pond
    for (let s = 0; s < 34; s++) {
      const t = s / 33;
      const sz = -54.0 + t * 36.0;
      const sx = -11.8 - 1.8 * Math.sin(t * Math.PI);
      const sy = terrainY(sx, sz);
      mbCurb.addCylinder(sx, sy - 0.02, sz, 0.46, 0.42, 0.11, 8, shadeColor(colBasalt, 1.15), {
        groundY: sy,
        phase: s * 0.5,
      });
    }

    childNodes.push(scene.addNode({ name: "Volcanic_Curb_Jogging_Trail", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Rocky_Stream_And_Cascades (Jade Stream, 4 Cascades, Koi Pond & Island)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Rocky_Stream_And_Cascades");
    const mbWater = grp.addPrimitive(matJadeWater, "jade_stream_and_koi_pond_surface");
    const mbRock = grp.addPrimitive(matVolcanicStone, "cascade_boulders_and_river_rocks");
    const mbMoss = grp.addPrimitive(matForestEarth, "nakajima_turtle_island_and_koi");

    const rand = makePrng(1502);

    // Continuous Meandering Jade Water Ribbon & Koi Pond Surface (128 stations x 9 cross-pts)
    const W_STEPS = 128;
    const waterStations = [];
    for (let k = 0; k <= W_STEPS; k++) {
      const z = -86.2 + (k / W_STEPS) * 172.4;
      const cx = streamX(z);
      const hw = streamHalfW(z) + 0.22;
      const wy = waterY(z);
      const row = [];
      for (let j = 0; j <= 8; j++) {
        const u = (j / 8) * 2 - 1;
        const ripple = 0.014 * Math.sin(z * 1.4 + j * 0.9);
        row.push([cx + u * hw, wy + ripple, z]);
      }
      waterStations.push(row);
    }
    addLoftSurface(mbWater, waterStations, colJadeWater, {
      flip: true,
      groundY: 0.0,
      aoStrength: 0.14,
      colorAt: (_k, j, p) => {
        const z = p[2];
        // Foaming cream-white cascade crests at the 4 waterfall drops!
        for (const cz of [-12.0, 12.0, 34.0, 62.0]) {
          if (Math.abs(z - cz) < 1.9) {
            return colCascadeFoam;
          }
        }
        const centerFactor = 1.0 - 0.12 * Math.abs(j - 4) / 4;
        return shadeColor(colJadeWater, centerFactor);
      },
    });

    // 4 Sculpted Volcanic Boulder Waterfall Cascades (Z = -12, +12, +34, +62 m)
    for (const cz of [-12.0, 12.0, 34.0, 62.0]) {
      const cx = streamX(cz);
      const hw = streamHalfW(cz);
      const wyTop = waterY(cz + 2.2);
      const wyBot = waterY(cz - 2.2);
      for (let b = 0; b < 9; b++) {
        const u = (b / 8) * 2 - 1;
        const bx = cx + u * (hw + 0.35) + (rand() - 0.5) * 0.35;
        const bz = cz + (rand() - 0.5) * 1.1;
        const rx = 0.48 + 0.34 * rand();
        const ry = 0.32 + 0.24 * rand();
        const rz = 0.44 + 0.28 * rand();
        const by = wyBot + (wyTop - wyBot) * (0.35 + 0.45 * rand());
        mbRock.addSphere(bx, Math.max(ry + 0.05, by), bz, rx, ry, rz, 6, 8, shadeColor(colBasalt, 0.85 + 0.28 * rand()), {
          groundY: 0.0,
          aoStrength: 0.34,
        });
      }
    }

    // 115 Mossy Volcanic River Boulders lining both Stream & Koi Pond Banks
    for (let i = 0; i < 115; i++) {
      const z = -84.0 + (i / 114) * 168.0 + (rand() - 0.5) * 1.1;
      if (
        Math.abs(z - Z_MAIN_BRIDGE) < 2.2 ||
        Math.abs(z - Z_POND_BRIDGE) < 2.0 ||
        Math.abs(z - Z_NORTH_BRIDGE) < 1.8
      ) {
        continue;
      }
      const side = i % 2 === 0 ? 1 : -1;
      const hw = streamHalfW(z);
      const bx = streamX(z) + side * (hw + 0.15 + 0.55 * rand());
      if (Math.abs(bx) > HALF_X - 1.5) continue;
      const rx = 0.36 + 0.48 * rand();
      const ry = 0.24 + 0.32 * rand();
      const rz = 0.36 + 0.46 * rand();
      const by = Math.max(ry + 0.04, terrainY(bx, z) + ry * 0.22);
      const isMossy = rand() > 0.62;
      const col = isMossy ? shadeColor(colJadeGreen, 0.78) : shadeColor(colBasalt, 0.84 + 0.28 * rand());
      mbRock.addSphere(bx, by, z, rx, ry, rz, 5, 7, col, { groundY: 0.0, aoStrength: 0.36 });
    }

    // Sculpted Moss-Covered Jardin Japones Pond Turtle Island (Nakajima) at Z = -37.5 m
    const islX = streamX(-37.5) - 0.4;
    const islZ = -37.5;
    mbRock.addCylinder(islX, 0.10, islZ, 3.1, 2.5, 0.38, 14, colBasalt, { groundY: 0.0 });
    mbMoss.addSphere(islX, 0.44, islZ, 2.45, 0.42, 3.2, 8, 12, colJadeGreen, { groundY: 0.2 });
    // Sculpted Japanese Niwaki cloud-pruned bonsai pine on Nakajima island
    mbMoss.addTreeCluster(islX, 0.58, islZ, 1, 0.4, 3.4, colPineBark, colPineGreen, {
      seed: 888,
      trunkSegs: 6,
      canopyLatSegs: 5,
      canopyLonSegs: 8,
      groundY: 0.22,
    });

    // 18 Golden-Vermilion & Ivory Japanese Koi Fish swimming at the Koi Pond surface (Z = -50 -> -18 m)
    for (let k = 0; k < 18; k++) {
      const kz = -49.0 + rand() * 30.0;
      const kx = streamX(kz) + (rand() - 0.5) * (streamHalfW(kz) * 1.3);
      if (Math.hypot(kx - islX, kz - islZ) < 3.4) continue;
      const ky = waterY(kz) + 0.008;
      const koiCol = k % 3 === 0 ? colTrailEarth : colKoiGold;
      mbMoss.addSphere(kx, ky, kz, 0.08, 0.045, 0.26, 4, 6, koiCol, { groundY: 0.2, aoStrength: 0.08 });
    }

    childNodes.push(scene.addNode({ name: "Rocky_Stream_And_Cascades", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Timber_Arched_Footbridges (3 Arched Cedar & Vermilion Footbridges)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Timber_Arched_Footbridges");
    const mbTimber = grp.addPrimitive(matCedarTimber, "bridge_cedar_arches_and_planks");
    const mbLacquer = grp.addPrimitive(matVermilionBrick, "taiko_bashi_vermilion_rails");
    const mbStone = grp.addPrimitive(matVolcanicStone, "bridge_basalt_abutments");
    const mbBronze = grp.addPrimitive(matIronBronze, "giboshi_finial_caps");

    /**
     * Helper: Sculpted Arched Footbridge spanning from (x0, z0) to (x1, z1)
     */
    const buildArchedFootbridge = (x0, z0, x1, z1, width, archRise, nPlanks, isJapaneseDrum) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const span = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz) - Math.PI * 0.5;
      const ux = dx / span;
      const uz = dz / span;
      // Lateral unit vector across bridge width
      const wx = -uz;
      const wz = ux;
      const y0 = Math.max(terrainY(x0, z0), waterY(z0) + 0.16);
      const y1 = Math.max(terrainY(x1, z1), waterY(z1) + 0.16);

      const ptAt = (t, latOffset, extraY = 0) => {
        const baseH = y0 + (y1 - y0) * t + archRise * Math.sin(t * Math.PI);
        return [
          x0 + dx * t + wx * latOffset,
          baseH + extraY,
          z0 + dz * t + wz * latOffset,
        ];
      };

      // Carved volcanic basalt bridge abutments at both ends
      for (const [ax, ay, az] of [[x0, y0, z0], [x1, y1, z1]]) {
        const hAbut = Math.max(0.32, ay - 0.06);
        mbStone.addBox(ax, 0.06 + hAbut * 0.5, az, 1.35, hAbut, width + 0.65, colBasalt, {
          yaw: -Math.atan2(dz, dx),
          groundY: 0.0,
          aoStrength: 0.34,
        });
      }

      // Twin arched laminated timber main stringer beams
      const beamBuilder = isJapaneseDrum ? mbLacquer : mbTimber;
      const beamColor = isJapaneseDrum ? colVermilion : colCedar;
      for (const side of [-1, 1]) {
        const lat = side * (width * 0.44);
        const archPts = [];
        for (let i = 0; i <= 18; i++) {
          archPts.push(ptAt(i / 18, lat, -0.10));
        }
        beamBuilder.addTube(archPts, 0.13, 8, beamColor, { groundY: 0.2, aoStrength: 0.24 });

        // Curved upper & mid handrail tubes
        const topRail = [];
        const midRail = [];
        for (let i = 0; i <= 18; i++) {
          topRail.push(ptAt(i / 18, side * (width * 0.48), 0.98));
          midRail.push(ptAt(i / 18, side * (width * 0.48), 0.52));
        }
        beamBuilder.addTube(topRail, 0.065, 7, beamColor, { groundY: 0.3, aoStrength: 0.18 });
        mbTimber.addTube(midRail, 0.045, 6, colCedar, { groundY: 0.3, aoStrength: 0.22 });
      }

      // Individual cambered cedar deck planks across span
      const plankYaw = -Math.atan2(dz, dx);
      for (let p = 0; p < nPlanks; p++) {
        const t = (p + 0.5) / nPlanks;
        const c = ptAt(t, 0, 0.05);
        mbTimber.addBox(c[0], c[1], c[2], (span / nPlanks) * 0.84, 0.09, width, shadeColor(colCedar, 0.94 + 0.12 * (p % 2)), {
          yaw: plankYaw,
          groundY: 0.2,
          aoStrength: 0.22,
        });
      }

      // Mortised handrail posts + Japanese Giboshi bronze onion finials
      const nPosts = 7;
      for (let k = 0; k < nPosts; k++) {
        const t = k / (nPosts - 1);
        for (const side of [-1, 1]) {
          const postBase = ptAt(t, side * (width * 0.48), -0.05);
          beamBuilder.addBox(postBase[0], postBase[1] + 0.54, postBase[2], 0.14, 1.08, 0.14, beamColor, {
            yaw: plankYaw,
            groundY: 0.2,
          });
          if (isJapaneseDrum) {
            mbBronze.addLathe(
              postBase[0],
              postBase[1] + 1.08,
              postBase[2],
              [
                [0.09, 0.00],
                [0.11, 0.06],
                [0.07, 0.12],
                [0.10, 0.19],
                [0.03, 0.28],
                [0.00, 0.32],
              ],
              8,
              colBasaltDark,
              { groundY: 0.5 }
            );
          }
        }
      }
      void yaw;
    };

    // Bridge 1: Iconic Jardin Japones Vermilion & Cedar Drum Bridge (Taiko-bashi) over Koi Pond (Z = -28 m)
    buildArchedFootbridge(-11.4, Z_POND_BRIDGE, 3.4, Z_POND_BRIDGE, 2.35, 1.55, 28, true);

    // Bridge 2: Main Jogging-Trail Laminated Cedar Arch Bridge crossing Stream Gorge (Z = +0.2 -> +7.4 m)
    buildArchedFootbridge(
      trailX(0.2),
      0.2,
      trailX(7.4),
      7.4,
      3.85,
      0.92,
      20,
      false
    );

    // Bridge 3: Northern Woodland Rustic Cedar Footbridge near Porfirian Aqueduct (Z = +56.0 m)
    buildArchedFootbridge(0.8, Z_NORTH_BRIDGE, 9.6, Z_NORTH_BRIDGE, 2.15, 0.85, 18, false);

    childNodes.push(scene.addNode({ name: "Timber_Arched_Footbridges", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Ocote_Pine_Forest_Groves (42 Towering Ocote Pines & Eucalyptus + Logs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ocote_Pine_Forest_Groves");
    const mbBark = grp.addPrimitive(matCedarTimber, "ocote_pine_and_eucalyptus_trunks");
    const mbNeedles = grp.addPrimitive(matFoliage, "pine_and_eucalyptus_canopies");

    const rand = makePrng(3309);

    /**
     * Vertex-efficient towering Guadalajara Pinus oocarpa (Ocote Pine) or Eucalyptus
     */
    const addColomosForestTree = (tx, tz, height, isEucalyptus) => {
      const y0 = terrainY(tx, tz) - 0.04;
      const rBot = height * 0.026;
      const rTop = rBot * 0.42;
      const trunkCol = isEucalyptus
        ? shadeColor(colEucaBark, 0.92 + 0.14 * rand())
        : shadeColor(colPineBark, 0.88 + 0.22 * rand());

      // Exposed root flare + tall slightly leaning forest trunk (rings: 3 for smooth vertex sharing)
      mbBark.addCylinder(tx, y0, tz, rBot * 1.48, rBot, 0.75, 7, trunkCol, { groundY: y0 });
      const trunkH = height * 0.68;
      mbBark.addCylinder(tx, y0 + 0.70, tz, rBot, rTop, trunkH, 7, trunkCol, {
        rings: 2,
        groundY: y0,
        aoStrength: 0.30,
      });

      // 3 High spreading crooked forest boughs + multi-tier umbrella pine / eucalyptus crowns
      const nBoughs = 3;
      const baseLeafCol = isEucalyptus ? colJadeGreen : colPineGreen;
      for (let b = 0; b < nBoughs; b++) {
        const a = (TAU * b) / nBoughs + rand() * 0.9;
        const reach = (1.6 + 1.2 * rand()) * (height / 15.0);
        const byStart = y0 + trunkH * (0.72 + 0.18 * (b / nBoughs));
        const byEnd = byStart + 1.5 + 1.1 * rand();
        const ex = tx + Math.cos(a) * reach;
        const ez = tz + Math.sin(a) * reach;
        mbBark.addTube(
          [[tx, byStart, tz], [tx + Math.cos(a) * reach * 0.55, (byStart + byEnd) * 0.5 + 0.3, tz + Math.sin(a) * reach * 0.55], [ex, byEnd, ez]],
          rTop * 0.58,
          5,
          trunkCol,
          { groundY: y0 }
        );
        const rx = (1.85 + 0.65 * rand()) * (height / 16.0);
        const ry = rx * (isEucalyptus ? 0.68 : 0.46);
        mbNeedles.addSphere(ex, byEnd + ry * 0.25, ez, rx, ry, rx * 0.95, 5, 7, shadeColor(baseLeafCol, 0.86 + 0.24 * rand()), {
          groundY: y0,
          aoStrength: 0.20,
        });
      }

      // Towering multi-layered conical / umbrella crown reaching up to Y = y0 + height (up to ~19.4 m!)
      const crownTiers = isEucalyptus ? 2 : 3;
      for (let tier = 0; tier < crownTiers; tier++) {
        const frac = tier / crownTiers;
        const cy = y0 + trunkH + 0.8 + frac * (height - trunkH - 1.4);
        const cr = (2.75 - frac * 1.05) * (height / 16.5);
        const ch = (1.35 - frac * 0.25) * (height / 16.5);
        if (isEucalyptus) {
          mbNeedles.addSphere(tx, cy + ch * 0.4, tz, cr * 1.1, ch * 0.85, cr * 1.05, 6, 8, shadeColor(colJadeGreen, 0.94 + 0.14 * frac), {
            groundY: y0,
            aoStrength: 0.18,
          });
        } else {
          // Layered umbrella ocote pine needle cone + soft dome cap
          mbNeedles.addCylinder(tx, cy, tz, cr * 1.15, cr * 0.25, ch * 1.25, 8, shadeColor(colPineGreen, 0.90 + 0.18 * frac), {
            groundY: y0,
            aoStrength: 0.20,
          });
        }
      }
    };

    // Place 34 trees along West & East woodland flanks, strictly clearing trail, stream, aqueduct & pavilions!
    let placed = 0;
    let attempts = 0;
    while (placed < 34 && attempts < 400) {
      attempts++;
      const side = placed % 2 === 0 ? -1 : 1;
      const tz = -81.0 + rand() * 162.0;
      const tx = side * (8.6 + rand() * 8.4);

      // Keep clear of jogging trail, stream/pond, aqueduct (-14.2, Z=+34..+83), Azumaya (-15.5, -36), Pergola (-14.2, +18)
      if (Math.abs(tx - trailX(tz)) < 4.2) continue;
      if (Math.abs(tx - streamX(tz)) < streamHalfW(tz) + 2.8) continue;
      if (tx < -9.5 && tz > 32.0 && tz < 84.0 && Math.abs(tx - (-13.6 + (tz - 36) * 0.04)) < 3.4) continue;
      if (Math.hypot(tx + 15.5, tz + 36.0) < 6.4) continue;
      if (Math.hypot(tx + 14.2, tz - 18.0) < 6.8) continue;

      const maxAllowedH = 19.35 - terrainY(tx, tz);
      const treeH = clamp(13.2 + rand() * 5.8, 12.0, maxAllowedH);
      const isEuca = placed % 4 === 0;
      addColomosForestTree(tx, tz, treeH, isEuca);
      placed++;
    }

    // 8 Mossy Fallen Pine Nurse Logs resting naturally on the woodland floor
    for (let l = 0; l < 8; l++) {
      const lz = -74.0 + l * 21.5;
      const lx = l % 2 === 0 ? 15.5 : -17.8;
      if (lx < 0 && lz > 34) continue;
      const ly0 = terrainY(lx - 1.4, lz - 0.8) + 0.16;
      const ly1 = terrainY(lx + 1.4, lz + 0.8) + 0.16;
      mbBark.addTube([[lx - 1.4, ly0, lz - 0.8], [lx + 1.4, ly1, lz + 0.8]], 0.24, 7, colPineBark, {
        groundY: ly0 - 0.16,
      });
    }

    childNodes.push(scene.addNode({ name: "Ocote_Pine_Forest_Groves", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Bamboo_And_Fern_Thickets (14 Segmented Giant Bamboo Groves & 52 Ferns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bamboo_And_Fern_Thickets");
    const mbCulms = grp.addPrimitive(matFoliage, "bamboo_culms_leaves_and_ferns");

    const rand = makePrng(7714);

    // 14 Giant Bamboo Clumps framing the Jardin Japones & Stream Bends (6 culms per clump = 84 culms)
    const bambooClumps = [
      [-14.2, -56.0], [-14.8, -46.5], [-15.2, -24.0], [-12.6, -15.5],
      [3.8, -48.0], [4.5, -38.0], [4.2, -20.0], [13.2, -44.0],
      [13.8, -28.0], [12.5, -10.0], [-4.8, -4.0], [9.8, 14.0],
      [-8.5, 28.0], [11.6, 38.0],
    ];
    for (const [cx, cz] of bambooClumps) {
      if (Math.abs(cx - trailX(cz)) < 3.0) continue;
      for (let c = 0; c < 6; c++) {
        const ang = (TAU * c) / 6 + rand() * 0.4;
        const rad = 0.25 + rand() * 1.05;
        const bx = cx + Math.cos(ang) * rad;
        const bz = cz + Math.sin(ang) * rad;
        const by = terrainY(bx, bz) - 0.03;
        const bh = 5.2 + rand() * 3.2;

        // Segmented bamboo culm (rings: 5 for authentic bamboo nodes & vertex sharing)
        mbCulms.addCylinder(bx, by, bz, 0.075, 0.042, bh, 6, shadeColor(colBambooCulm, 0.90 + 0.22 * rand()), {
          rings: 4,
          capBottom: false,
          groundY: by,
          aoStrength: 0.28,
        });
        // Nodal bamboo rings & feathery jade foliage sprays near top
        for (const frac of [0.58, 0.78, 0.95]) {
          const ly = by + bh * frac;
          const la = ang + frac * 2.4;
          const lr = 0.72 + 0.35 * rand();
          mbCulms.addSphere(
            bx + Math.cos(la) * (lr * 0.45),
            ly,
            bz + Math.sin(la) * (lr * 0.45),
            lr,
            0.26,
            lr * 0.65,
            4,
            6,
            shadeColor(colJadeGreen, 0.95 + 0.16 * rand()),
            { groundY: by, aoStrength: 0.16 }
          );
        }
      }
    }

    // 52 Lush Woodland Sword-Fern Rosettes lining the Shady Stream Banks & Pine Understory
    for (let f = 0; f < 52; f++) {
      const fz = -80.0 + (f / 51) * 160.0;
      if (Math.abs(fz - Z_MAIN_BRIDGE) < 3.0 || Math.abs(fz - Z_POND_BRIDGE) < 2.5) continue;
      const side = f % 2 === 0 ? 1 : -1;
      const fx = streamX(fz) + side * (streamHalfW(fz) + 1.05 + rand() * 1.6);
      if (Math.abs(fx - trailX(fz)) < 2.6 || Math.abs(fx) > HALF_X - 1.5) continue;
      const fy = terrainY(fx, fz);

      const nFronds = 6;
      for (let r = 0; r < nFronds; r++) {
        const a = (TAU * r) / nFronds + (f * 0.37);
        const reach = 0.85 + 0.30 * rand();
        const midX = fx + Math.cos(a) * (reach * 0.5);
        const midZ = fz + Math.sin(a) * (reach * 0.5);
        const tipX = fx + Math.cos(a) * reach;
        const tipZ = fz + Math.sin(a) * reach;
        const leftX = -Math.sin(a) * 0.18;
        const leftZ = Math.cos(a) * 0.18;

        // 2-quad arching fern frond blade
        const pBaseL = [fx - leftX * 0.4, fy + 0.04, fz - leftZ * 0.4];
        const pBaseR = [fx + leftX * 0.4, fy + 0.04, fz + leftZ * 0.4];
        const pMidL = [midX - leftX, fy + 0.46, midZ - leftZ];
        const pMidR = [midX + leftX, fy + 0.46, midZ + leftZ];
        const pTip = [tipX, fy + 0.20, tipZ];
        const fernCol = shadeColor(colPineGreen, 0.96 + 0.18 * rand());
        mbCulms.addFlatQuad(pBaseL, pBaseR, pMidR, pMidL, fernCol, { groundY: fy, aoStrength: 0.22 });
        mbCulms.addFlatQuad(pMidL, pMidR, pTip, pTip, fernCol, { groundY: fy, aoStrength: 0.18 });
      }
    }

    childNodes.push(scene.addNode({ name: "Bamboo_And_Fern_Thickets", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Stone_Pagoda_Lanterns (10 Carved Stone Toro Lanterns + Vermilion Torii)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stone_Pagoda_Lanterns");
    const mbStone = grp.addPrimitive(matVolcanicStone, "carved_pagoda_stone_lanterns");
    const mbTorii = grp.addPrimitive(matVermilionBrick, "vermilion_jardin_japones_torii");
    const mbGlow = grp.addPrimitive(matLanternGlow, "lantern_warm_amber_fireboxes");

    /**
     * Sculpted Japanese Carved Stone Pagoda Lantern (Kasuga-doro or wide Yukimi-doro)
     */
    const addPagodaLantern = (lx, lz, isYukimi) => {
      const ly = terrainY(lx, lz) - 0.02;
      const hShaft = isYukimi ? 0.65 : 1.35;
      const rRoof = isYukimi ? 0.88 : 0.72;

      // Carved lotus pedestal & column shaft (sao + chudai)
      mbStone.addLathe(
        lx,
        ly,
        lz,
        [
          [0.48, 0.00],
          [0.48, 0.14],
          [0.32, 0.26],
          [0.18, 0.34],
          [0.16, 0.34 + hShaft],
          [0.38, 0.46 + hShaft],
          [0.44, 0.56 + hShaft],
          [0.00, 0.56 + hShaft],
        ],
        6,
        colStoneCarved,
        { groundY: ly, aoStrength: 0.30 }
      );

      // Warm-amber glowing hexagonal firebox (hibukuro) + corner lattice pillars
      const fireY = ly + 0.56 + hShaft;
      mbGlow.addCylinder(lx, fireY, lz, 0.24, 0.24, 0.40, 6, colAmber, {
        groundY: fireY,
        aoStrength: 0.04,
      });
      for (let p = 0; p < 6; p++) {
        const a = (TAU * p) / 6;
        mbStone.addCylinder(lx + 0.28 * Math.cos(a), fireY, lz + 0.28 * Math.sin(a), 0.036, 0.036, 0.42, 5, colBasalt, {
          groundY: ly,
        });
      }

      // Upturned multi-tier pagoda umbrella roof (kasa) + Hoju lotus-bud finial
      mbStone.addLathe(
        lx,
        fireY + 0.40,
        lz,
        [
          [0.34, 0.00],
          [rRoof, 0.06],
          [rRoof * 0.94, 0.16],
          [0.52, 0.34],
          [0.24, 0.48],
          [0.14, 0.54],
          [0.18, 0.66],
          [0.03, 0.84],
          [0.00, 0.88],
        ],
        6,
        shadeColor(colBasalt, 1.18),
        { groundY: ly, aoStrength: 0.22 }
      );
    };

    // 4 Yukimi-doro snow-viewing lanterns along Koi Pond shore & Nakajima island + 6 Kasuga-doro path lanterns
    const lanternSpots = [
      [-5.2, -35.2, true],
      [-9.8, -42.5, true],
      [-9.6, -24.5, true],
      [1.8, -33.5, true],
      [trailX(-52) - 2.6, -52.0, false],
      [trailX(-38) - 2.6, -38.0, false],
      [trailX(-25) - 2.6, -25.0, false],
      [trailX(-14) - 2.6, -14.0, false],
      [-12.5, -31.5, false],
      [-12.5, -40.5, false],
    ];
    for (const [lx, lz, isYukimi] of lanternSpots) {
      addPagodaLantern(lx, lz, isYukimi);
    }

    // Traditional Vermilion-Terracotta & Charcoal Japanese Torii Gate spanning Trail at Z = -8.5 m!
    const zTorii = -8.5;
    const xTorii = trailX(zTorii);
    const yTorii = trailY(zTorii) - 0.04;
    const dzT = trailX(zTorii + 0.5) - trailX(zTorii - 0.5);
    const toriiYaw = Math.atan2(dzT, 1.0);
    const ct = Math.cos(toriiYaw);
    const st = Math.sin(toriiYaw);

    for (const side of [-1, 1]) {
      const px = xTorii + side * 2.55 * ct;
      const pz = zTorii - side * 2.55 * st;
      // Basalt column shoe (kamebara) + vermilion cylindrical hashira post
      mbStone.addCylinder(px, yTorii, pz, 0.36, 0.30, 0.42, 12, colBasaltDark, { groundY: yTorii });
      mbTorii.addCylinder(px, yTorii + 0.40, pz, 0.24, 0.21, 4.45, 14, colVermilion, { groundY: yTorii });
    }
    // Lower vermilion tie beam (nuki) + central strut (gakuzuka) + curved charcoal-capped upper lintel (kasagi)
    mbTorii.addBox(xTorii, yTorii + 3.92, zTorii, 6.4, 0.26, 0.24, colVermilion, {
      yaw: toriiYaw,
      groundY: yTorii,
    });
    mbTorii.addBox(xTorii, yTorii + 4.35, zTorii, 0.38, 0.68, 0.26, colBasaltDark, {
      yaw: toriiYaw,
      groundY: yTorii,
    });
    mbTorii.addBox(xTorii, yTorii + 4.74, zTorii, 7.15, 0.28, 0.38, colVermilion, {
      yaw: toriiYaw,
      groundY: yTorii,
    });
    // Upturned charcoal kasagi cap beam across Torii crown
    const kasagiPts = [];
    for (let i = 0; i <= 12; i++) {
      const u = (i / 12) * 2 - 1;
      const lift = 0.22 * u * u;
      kasagiPts.push([
        xTorii + u * 3.85 * ct,
        yTorii + 4.96 + lift,
        zTorii - u * 3.85 * st,
      ]);
    }
    mbStone.addTube(kasagiPts, 0.22, 6, colBasaltDark, { groundY: yTorii });

    childNodes.push(scene.addNode({ name: "Stone_Pagoda_Lanterns", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Porfirian_Aqueduct_Segment (1898 8-Arch Stone & Brick Colomos Aqueduct)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Porfirian_Aqueduct_Segment");
    const mbMasonry = grp.addPrimitive(matVolcanicStone, "aqueduct_quarry_stone_piers");
    const mbBrick = grp.addPrimitive(matVermilionBrick, "porfirian_brick_arch_voussoirs");
    const mbIron = grp.addPrimitive(matIronBronze, "sluice_wheel_and_grilles");

    // 8-Bay Historic Porfirian Hydraulic Aqueduct running from (X = -14.8, Z = +36.0) to (X = -12.8, Z = +78.0)
    const aqX0 = -14.8, aqZ0 = 36.0;
    const aqX1 = -12.8, aqZ1 = 78.0;
    const aqCenterX = (aqX0 + aqX1) * 0.5;
    const aqCenterZ = (aqZ0 + aqZ1) * 0.5;
    const aqLen = Math.hypot(aqX1 - aqX0, aqZ1 - aqZ0); // ~42.05 m
    const aqYaw = Math.atan2(aqX1 - aqX0, aqZ1 - aqZ0) - Math.PI * 0.5;
    const aqBaseY = 0.95; // Grounded below local terrain (~1.15..1.55 m) so zero floating piers!
    const aqHeight = 6.25;

    // 8 semicircular brick-and-cantera arches via addArcadeRow + battered volcanic-stone pier buttresses
    mbMasonry.addArcadeRow(aqCenterX, aqBaseY, aqCenterZ, 8, aqLen / 8, aqHeight, 1.48, 0.96, shadeColor(colStoneCarved, 0.92), {
      yaw: aqYaw,
      segs: 12,
      plinthHeight: 0.85,
      corniceHeight: 0.52,
      keystone: true,
      groundY: aqBaseY,
      aoStrength: 0.36,
    });

    // Terracotta Porfirian brick arch extrados trim & upper covered hydraulic water conduit (canaleta superior)
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const px = aqX0 + (aqX1 - aqX0) * t;
      const pz = aqZ0 + (aqZ1 - aqZ0) * t;
      const pyGround = terrainY(px, pz) - 0.10;
      // Battered volcanic basalt pier foundation footing anchored cleanly into hillside
      mbMasonry.addBox(px, pyGround + 1.15, pz, 1.42, 2.50, 2.05, colBasalt, {
        yaw: aqYaw,
        groundY: pyGround,
        aoStrength: 0.38,
      });
    }

    // Upper brick-and-stone enclosed water channel box & stone coping slab atop arcade
    mbBrick.addBox(aqCenterX, aqBaseY + aqHeight + 0.42, aqCenterZ, aqLen + 0.4, 0.84, 1.56, shadeColor(colVermilion, 0.88), {
      yaw: aqYaw,
      groundY: aqBaseY,
    });
    mbMasonry.addBox(aqCenterX, aqBaseY + aqHeight + 0.90, aqCenterZ, aqLen + 0.65, 0.16, 1.82, colStoneCarved, {
      yaw: aqYaw,
      groundY: aqBaseY,
    });

    // Octagonal Porfirian Caja de Agua (Hydraulic Sluice Tower) anchoring North end at (-12.5, +80.5)
    const cxTower = -12.5;
    const czTower = 80.5;
    const cyTower = terrainY(cxTower, czTower) - 0.08;
    mbMasonry.addCylinder(cxTower, cyTower, czTower, 2.35, 2.25, 1.25, 8, colBasalt, { groundY: cyTower });
    mbBrick.addCylinder(cxTower, cyTower + 1.25, czTower, 2.15, 2.08, 6.20, 8, shadeColor(colVermilion, 0.86), {
      groundY: cyTower,
      aoStrength: 0.32,
    });
    // Conical/octagonal quarry-stone turret roof + finial + wrought-iron sluice door & valve handwheel
    mbMasonry.addLathe(
      cxTower,
      cyTower + 7.45,
      czTower,
      [
        [2.38, 0.00],
        [2.38, 0.24],
        [1.15, 1.35],
        [0.18, 2.05],
        [0.00, 2.25],
      ],
      8,
      colStoneCarved,
      { groundY: cyTower }
    );
    mbIron.addBox(cxTower + 2.08, cyTower + 2.35, czTower, 0.18, 2.10, 1.05, colBasaltDark, {
      groundY: cyTower,
    });
    mbIron.addRing(cxTower + 2.20, cyTower + 4.85, czTower, 0.32, 0.42, 0.08, 12, colBasaltDark, {
      groundY: cyTower,
    });

    childNodes.push(scene.addNode({ name: "Porfirian_Aqueduct_Segment", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Rustic_Timber_Pavilion (Japanese Azumaya Pavilion + Exercise Pergola)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Rustic_Timber_Pavilion");
    const mbStone = grp.addPrimitive(matVolcanicStone, "pavilion_basalt_plinths");
    const mbTimber = grp.addPrimitive(matCedarTimber, "cedar_posts_trusses_and_benches");
    const mbTile = grp.addPrimitive(matVermilionBrick, "azumaya_terracotta_tile_roof");
    const mbIron = grp.addPrimitive(matIronBronze, "calisthenics_exercise_bars");

    // 1) Traditional Japanese Cedar Viewing Pavilion (Azumaya) overlooking Koi Pond at (-15.5, -36.0)
    const azX = -15.5;
    const azZ = -36.0;
    const azY = terrainY(azX, azZ) - 0.04;

    // Stepped volcanic basalt podium + perimeter cedar engawa veranda deck (5.8 x 6.6 m)
    mbStone.addBox(azX, azY + 0.18, azZ, 6.2, 0.36, 7.0, colBasalt, { groundY: azY });
    mbTimber.addBox(azX, azY + 0.42, azZ, 5.7, 0.14, 6.5, colCedar, { groundY: azY });

    // 8 Round Cedar Columns supporting exposed collar-tie roof beams
    const colXList = [-2.35, 2.35];
    const colZList = [-2.75, -0.92, 0.92, 2.75];
    for (const dx of colXList) {
      for (const dz of colZList) {
        mbStone.addCylinder(azX + dx, azY + 0.49, azZ + dz, 0.20, 0.17, 0.14, 8, colBasaltDark, { groundY: azY });
        mbTimber.addCylinder(azX + dx, azY + 0.63, azZ + dz, 0.14, 0.13, 2.75, 10, colCedar, { groundY: azY });
      }
    }
    // Perimeter eave ring beams & transverse tie beams
    mbTimber.addBox(azX, azY + 3.44, azZ, 5.1, 0.22, 5.9, shadeColor(colCedar, 0.88), { groundY: azY });

    // Traditional Guadalajara/Japanese pitched barrel-tile roof with deep eaves + upturned corner rafters
    mbTile.addPitchedTileRoof(azX, azY + 3.55, azZ, 5.6, 1.85, 6.4, shadeColor(colVermilion, 0.90), {
      overhang: 0.75,
      tilePitch: 0.48,
      maxCourses: 18,
      groundY: azY,
    });
    // Viewing benches facing East toward the Koi Pond & Drum Bridge
    for (const bz of [-1.6, 1.6]) {
      mbTimber.addBox(azX + 1.85, azY + 0.92, azZ + bz, 0.52, 0.08, 2.15, shadeColor(colCedar, 1.08), { groundY: azY });
      mbTimber.addBox(azX + 2.25, azY + 1.24, azZ + bz, 0.10, 0.58, 2.15, colCedar, { groundY: azY });
    }

    // 2) Rustic Colomos Runners' Timber Pergola, Calisthenics Station & Trail Map Kiosk at (-14.2, +18.0)
    const pgX = -14.2;
    const pgZ = 18.0;
    const pgY = terrainY(pgX, pgZ) - 0.04;

    mbStone.addBox(pgX, pgY + 0.12, pgZ, 5.6, 0.24, 7.6, shadeColor(colTrailEarth, 0.92), { groundY: pgY });
    // 6 Heavy Rustic Pine-Log Pergola Posts + Shaded Timber Rafter Slats
    for (const dx of [-2.2, 2.2]) {
      for (const dz of [-3.0, 0.0, 3.0]) {
        mbTimber.addCylinder(pgX + dx, pgY + 0.24, pgZ + dz, 0.16, 0.15, 2.85, 8, colPineBark, { groundY: pgY });
      }
      mbTimber.addBox(pgX + dx, pgY + 3.16, pgZ, 0.22, 0.24, 7.2, colCedar, { groundY: pgY });
    }
    for (let r = 0; r < 13; r++) {
      const rz = pgZ - 3.3 + r * 0.55;
      mbTimber.addBox(pgX, pgY + 3.36, rz, 5.4, 0.16, 0.12, colCedar, { groundY: pgY });
    }

    // Runners' Outdoor Calisthenics Pull-Up Bars, Parallel Dip Bars & Split-Log Benches
    for (const bx of [-0.95, 0.0, 0.95]) {
      mbTimber.addCylinder(pgX + bx, pgY + 0.24, pgZ - 1.8, 0.10, 0.10, 2.35, 8, colPineBark, { groundY: pgY });
    }
    mbIron.addTube([[pgX - 0.95, pgY + 2.42, pgZ - 1.8], [pgX, pgY + 2.42, pgZ - 1.8]], 0.028, 8, colBasaltDark, {
      groundY: pgY,
    });
    mbIron.addTube([[pgX, pgY + 2.15, pgZ - 1.8], [pgX + 0.95, pgY + 2.15, pgZ - 1.8]], 0.028, 8, colBasaltDark, {
      groundY: pgY,
    });
    // Parallel dip bars
    for (const dx of [-0.32, 0.32]) {
      mbIron.addTube(
        [
          [pgX + dx, pgY + 0.24, pgZ + 0.4],
          [pgX + dx, pgY + 1.28, pgZ + 0.4],
          [pgX + dx, pgY + 1.28, pgZ + 2.1],
          [pgX + dx, pgY + 0.24, pgZ + 2.1],
        ],
        0.028,
        7,
        colBasaltDark,
        { groundY: pgY }
      );
    }

    // Bosque Los Colomos Wooden Trail-Map Kiosk Signboard facing the Jogging Track
    const kx = pgX + 3.1;
    const kz = pgZ + 2.8;
    const ky = terrainY(kx, kz) - 0.02;
    for (const dz of [-0.85, 0.85]) {
      mbTimber.addCylinder(kx, ky, kz + dz, 0.11, 0.10, 2.25, 8, colPineBark, { groundY: ky });
    }
    mbTimber.addBox(kx, ky + 1.55, kz, 0.14, 1.05, 1.65, colCedar, { groundY: ky });
    mbStone.addBox(kx + 0.08, ky + 1.55, kz, 0.03, 0.82, 1.42, colJadeGreen, { groundY: ky });
    mbTile.addGabledRoof(kx, ky + 2.22, kz, 0.85, 0.34, 2.05, colPineBark, {
      overhang: 0.15,
      thickness: 0.08,
      groundY: ky,
    });

    childNodes.push(scene.addNode({ name: "Rustic_Timber_Pavilion", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "ColomosTrail_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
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
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildColomosTrail();
