#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C06 - Av. Chapultepec Sur Camellon Cultural Bloque 3 (La Paz-Libertad)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Paseo Chapultepec Cultural Median between Av. La Paz & Calle Libertad):
 *   - 34 x 14.5 x 150 m cultural promenade & twin tree-lined roadways grounded strictly at Y = 0.000 m
 *   - 9.2 m wide raised checkered basalt-and-cantera central camellon, refuge islands & table crosswalks
 *   - 4 stepped parota-wood cultural amphitheater bleacher forums + 16 promenade reading/chess benches
 *   - Central open-air steel-and-timber Street-Art Mural Exhibition Pavilion with 8 3D mosaic mural walls
 *   - 12 restored Colonia Americana Porfirian townhouses on West row with balconies & corner turrets (14.4 m)
 *   - 12 contemporary & mid-century design boutiques, galleries & taprooms on East row with roof terraces
 *   - Vaulted colonnade of 24 blooming Jacaranda & Ficus trees arching across the camellon
 *   - 2 MiBici bike-share docking bays (14 sculpted city bikes) + 26 median lamps & overhead string lights
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "C06";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards || []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const nPts = profileRY.length;
  if (nPts < 2) return;

  const norms = [];
  for (let s = 0; s < nPts; s++) {
    let nrSum = 0;
    let nySum = 0;
    if (s > 0) {
      const dr = profileRY[s][0] - profileRY[s - 1][0];
      const dy = profileRY[s][1] - profileRY[s - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    if (s < nPts - 1) {
      const dr = profileRY[s + 1][0] - profileRY[s][0];
      const dy = profileRY[s + 1][1] - profileRY[s][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    const nl = Math.hypot(nrSum, nySum) || 1;
    norms.push([nrSum / nl, nySum / nl]);
  }

  const ringStarts = [];
  let accumV = 0;
  for (let s = 0; s < nPts; s++) {
    if (s > 0) {
      accumV += Math.hypot(
        profileRY[s][0] - profileRY[s - 1][0],
        profileRY[s][1] - profileRY[s - 1][1]
      );
    }
    const [r, py] = profileRY[s];
    const [nr, ny] = norms[s];
    const wy = y0 + py;
    const col = shadeColor(rgba, aoShade(wy, ny, groundY, aoStr, extra));
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r * ca, wy, cz + r * sa, nr * ca, ny, nr * sa, i / nSeg, accumV * 0.5, col);
    }
  }

  for (let s = 0; s < nPts - 1; s++) {
    const r0 = profileRY[s][0];
    const r1 = profileRY[s + 1][0];
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    if (deg0 && deg1) continue;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
      else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
      else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

function addBalconyWindow(mbStone, mbIron, mbGlass, wallX, floorY, cz, winW, winH, normalX, cols, pediment = false) {
  const bx = wallX + normalX * 0.34;
  mbStone.addBox(bx, floorY - 0.08, cz, 0.68, 0.16, winW + 0.52, cols.roseStone, { groundY: 0.28 });
  for (const dz of [-winW * 0.36, winW * 0.36]) {
    mbStone.addBox(wallX + normalX * 0.24, floorY - 0.25, cz + dz, 0.46, 0.18, 0.18, shadeColor(cols.roseStone, 0.88), {
      groundY: 0.28,
    });
  }
  mbStone.addBox(wallX + normalX * 0.06, floorY + winH * 0.5, cz, 0.14, winH + 0.24, winW + 0.28, cols.creamCantera, {
    groundY: 0.28,
  });
  mbGlass.addBox(wallX + normalX * 0.10, floorY + winH * 0.5, cz, 0.10, winH, winW, cols.warmGlass, {
    groundY: 0.28,
  });

  if (pediment) {
    mbStone.addGabledRoof(wallX + normalX * 0.16, floorY + winH + 0.12, cz, 0.34, 0.36, winW + 0.50, cols.roseStone, {
      ridgeAlong: "x",
      overhang: 0.08,
      groundY: floorY + 2.0,
    });
  }

  const railX = wallX + normalX * 0.62;
  const span = winW + 0.44;
  mbIron.addBox(railX, floorY + 0.96, cz, 0.045, 0.045, span, cols.darkIron, { groundY: 0.28 });
  mbIron.addBox(railX, floorY + 0.10, cz, 0.04, 0.04, span, cols.darkIron, { groundY: 0.28 });
  for (const sz of [-1, 1]) {
    mbIron.addBox(wallX + normalX * 0.31, floorY + 0.96, cz + sz * span * 0.5, 0.62, 0.045, 0.045, cols.darkIron, {
      groundY: 0.28,
    });
  }
  for (let p = 0; p <= 5; p++) {
    const pz = cz - span * 0.5 + (span * p) / 5;
    mbIron.addCylinder(railX, floorY + 0.08, pz, 0.018, 0.018, 0.88, 4, cols.darkIron, {
      capTop: false,
      capBottom: false,
      groundY: 0.28,
    });
  }
}

function addJacarandaTree(mbTrunk, mbCanopy, tx, y0, tz, height, leanX, cols, seed, bounds) {
  const rng = makeRng(seed);
  const trunkH = height * 0.36;
  const fork = [tx + leanX * 0.6, y0 + trunkH, tz + (rng() - 0.5) * 0.5];

  mbTrunk.addTube([[tx, y0, tz], [tx + leanX * 0.28, y0 + trunkH * 0.5, tz], fork], 0.24, 6, cols.timberEarth, {
    groundY: y0,
  });

  for (let b = 0; b < 6; b++) {
    const a = (TAU * b) / 6 + rng() * 0.4;
    const dx = Math.cos(a) * 0.85 + leanX * 0.45;
    const dz = Math.sin(a);
    const reach = height * (0.26 + 0.09 * rng());
    const ex = clamp(fork[0] + dx * reach, -bounds.maxX + 2.3, bounds.maxX - 2.3);
    const ez = clamp(fork[2] + dz * reach, -bounds.maxZ + 2.3, bounds.maxZ - 2.3);
    const ey = fork[1] + height * (0.34 + 0.12 * rng());

    mbTrunk.addTube([fork, [(fork[0] + ex) * 0.5, (fork[1] + ey) * 0.5 + 0.6, (fork[2] + ez) * 0.5], [ex, ey, ez]], 0.10, 5, cols.timberEarth, {
      groundY: y0,
    });

    const rx = 1.95 + 0.45 * rng();
    const ry = rx * 0.58;
    const cx = clamp(ex, -bounds.maxX + rx + 0.05, bounds.maxX - rx - 0.05);
    const cz = clamp(ez, -bounds.maxZ + rx + 0.05, bounds.maxZ - rx - 0.05);
    const leafCol = b % 4 === 3 ? cols.jadeGreen : cols.jacaranda;

    mbCanopy.addSphere(cx, ey + 0.2, cz, rx, ry, rx, 6, 9, shadeColor(leafCol, 0.88 + 0.24 * rng()), {
      groundY: y0 + 2.0,
      aoStrength: 0.18,
    });
  }
  const cRx = 2.25;
  mbCanopy.addSphere(
    clamp(fork[0] + leanX * 0.7, -bounds.maxX + cRx + 0.1, bounds.maxX - cRx - 0.1),
    y0 + height - 0.95,
    clamp(fork[2], -bounds.maxZ + cRx + 0.1, bounds.maxZ - cRx - 0.1),
    cRx,
    1.30,
    cRx,
    6,
    9,
    shadeColor(cols.jacaranda, 1.05),
    { groundY: y0 + 3.0, aoStrength: 0.16 }
  );
}

function addMiBiciBikeZ(mbFrame, mbMetal, mbDark, bx, y0, bz, cols) {
  // Bike aligned along Z inside camellon bay!
  const rW = 0.33;
  const zF = bz + 0.18;
  const zR = bz + 1.22;

  for (const wz of [zF, zR]) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      pts.push([bx, y0 + rW + 0.02 + Math.sin(a) * rW, wz + Math.cos(a) * rW]);
    }
    mbDark.addTube(pts, 0.028, 5, cols.darkIron, { groundY: y0 });
  }
  mbFrame.addTube([[bx, y0 + rW + 0.02, zF], [bx, y0 + 0.95, zF - 0.08]], 0.022, 5, cols.accentOrange, {
    groundY: y0,
  });
  mbFrame.addTube(
    [
      [bx, y0 + 0.74, zF - 0.04],
      [bx, y0 + 0.42, bz + 0.66],
      [bx, y0 + rW + 0.02, zR],
    ],
    0.024,
    5,
    cols.jadeGreen,
    { groundY: y0 }
  );
  mbFrame.addTube([[bx, y0 + 0.42, bz + 0.66], [bx, y0 + 0.86, bz + 0.80]], 0.022, 5, cols.accentOrange, {
    groundY: y0,
  });
  mbMetal.addTube(
    [
      [bx - 0.25, y0 + 0.97, zF - 0.10],
      [bx, y0 + 0.95, zF - 0.08],
      [bx + 0.25, y0 + 0.97, zF - 0.10],
    ],
    0.016,
    4,
    cols.creamCantera,
    { groundY: y0 }
  );
  mbDark.addBox(bx, y0 + 0.89, bz + 0.82, 0.16, 0.06, 0.24, cols.darkIron, { groundY: y0 });
  mbFrame.addBox(bx, y0 + 0.76, zF + 0.10, 0.28, 0.20, 0.22, cols.accentOrange, { groundY: y0 });
}

function buildC06() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C06_Chapultepec_Camellon_Cultural_B3_LaPaz_Libertad");

  // Paseo Chapultepec Cultural PBR Materials (Strict Zero-Blue!)
  const matAsphaltBasalt = scene.addMaterial("Asfalto_Y_Basalto_Chapultepec", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matRoseCantera = scene.addMaterial("Cantera_Rosa_Y_Damero_Camellon", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matParotaTimber = scene.addMaterial("Madera_Parota_Anfiteatros", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matMuralArt = scene.addMaterial("Murales_Arte_Urbano_Chapu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.48,
  });
  const matDarkIron = scene.addMaterial("Acero_Pabellon_Y_Balcones", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.40,
  });
  const matJacarandaFoliage = scene.addMaterial("Jacarandas_Y_Jardines_Chapu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWarmGlass = scene.addMaterial("Vitrinas_Boutiques_Ambar", {
    baseColorFactor: [1, 0.90, 0.72, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.22,
    emissiveFactor: [0.22, 0.13, 0.04],
  });
  const matAmberGlow = scene.addMaterial("Guirnaldas_Y_Faroles_Ambar", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.60, 0.16],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    timberEarth: hexToLinear("#6B5B4E"),
    roseStone: hexToLinear("#D8A994"),
    creamCantera: hexToLinear("#E8D8C4"),
    jacaranda: hexToLinear("#9B6BA8"),
    jadeGreen: hexToLinear("#2D6A4F"),
    darkIron: hexToLinear("#3A3531"),
    asphaltDark: hexToLinear("#2B2825"),
    marigoldGold: hexToLinear("#E6B44C"),
    accentOrange: hexToLinear("#FF6B00"),
    terracotta: hexToLinear("#B85032"),
    warmGlass: hexToLinear("#725438"),
    amberGlow: hexToLinear("#FFB74D"),
  };

  const bounds = { maxX: 17.0, maxZ: 75.0 };
  const roadY = 0.16;
  const medY = 0.32;
  const swY = 0.28;

  const childNodes = [];

  // =========================================================================
  // PART 1: Roadways_And_Pedestrian_Islands (34 x 150 m Boulevard & Camellon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roadways_And_Pedestrian_Islands");
    const mbRoad = grp.addPrimitive(matAsphaltBasalt, "twin_roadways_ciclovia_and_islands");
    const mbCamellon = grp.addPrimitive(matRoseCantera, "checkered_cultural_camellon_and_sidewalks");

    // Full 34.0 x 150.0 m grounded base slab (cy = 0.08, sy = 0.16 -> minY = 0.0000 m exact!)
    mbRoad.addBox(0, 0.08, 0, 34.0, 0.16, 150.0, cols.asphaltDark, {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Central 9.2 m Wide Raised Paseo Chapultepec Camellon Cultural (X in [-4.6, +4.6], Z in [-71.5, +71.5], Y = 0.32 m)
    mbCamellon.addBox(0, 0.24, 0, 9.2, 0.16, 143.0, cols.creamCantera, { groundY: roadY });
    // Iconic Chapultepec Rose-Cantera & Dark-Basalt Checkered Promenade Carpet Squares!
    for (let pz = -68.0; pz <= 68.01; pz += 4.0) {
      const even = Math.round((pz + 68) / 4) % 2 === 0;
      mbCamellon.addBox(even ? -1.4 : 1.4, medY + 0.008, pz, 2.6, 0.016, 3.6, cols.roseStone, {
        groundY: medY,
      });
      mbRoad.addBox(even ? 1.4 : -1.4, medY + 0.008, pz, 2.6, 0.016, 3.6, cols.timberEarth, {
        groundY: medY,
      });
    }
    // Landscaped garden beds along both outer edges of the camellon (X = +/- 3.85 m)
    for (const sx of [-1, 1]) {
      for (const gz of [-46.0, 0.0, 46.0]) {
        mbRoad.addBox(sx * 3.85, medY + 0.06, gz, 1.15, 0.12, 34.0, cols.jadeGreen, { groundY: medY });
      }
    }

    // 6 Raised Pedestrian Table Crosswalks & Refuge Islands (La Paz end Z=-72.5, Mid-block Z=0, Libertad end Z=+72.5)
    for (const cz of [-72.5, 0.0, 72.5]) {
      for (const sx of [-1, 1]) {
        mbRoad.addBox(sx * 7.1, roadY + 0.025, cz, 4.8, 0.05, 3.8, cols.terracotta, { groundY: 0.0 });
        for (let st = -1.6; st <= 1.61; st += 0.8) {
          mbCamellon.addBox(sx * 7.1 + st, roadY + 0.054, cz, 0.38, 0.01, 3.4, cols.creamCantera, {
            groundY: 0.0,
          });
        }
      }
      if (Math.abs(cz) > 50) {
        // Tapered pedestrian refuge island nose beyond the camellon
        mbCamellon.addCylinder(0, roadY, cz, 2.4, 2.35, 0.16, 14, cols.roseStone, { groundY: roadY });
      }
    }

    // Curbside Protected Ciclovia Strips (X = +/- 8.9 m) + West & East Sidewalks (X in [-17.0, -9.6] & [+9.6, +17.0])
    for (const sx of [-1, 1]) {
      mbRoad.addBox(sx * 8.9, roadY + 0.01, 0, 1.35, 0.02, 149.6, cols.terracotta, { groundY: 0.0 });
      mbCamellon.addBox(sx * 8.15, roadY + 0.07, 0, 0.22, 0.14, 142.0, cols.creamCantera, { groundY: 0.0 });

      mbCamellon.addBox(sx * 13.3, 0.22, 0, 7.4, 0.12, 150.0, cols.creamCantera, { groundY: roadY });
      mbCamellon.addBox(sx * 9.72, 0.225, 0, 0.26, 0.13, 150.0, cols.roseStone, { groundY: roadY });
    }

    childNodes.push(scene.addNode({ name: "Roadways_And_Pedestrian_Islands", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Amphitheater_Median_Benches (4 Stepped Wood Amphitheaters & Benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Amphitheater_Median_Benches");
    const mbWood = grp.addPrimitive(matParotaTimber, "stepped_parota_amphitheater_bleachers");
    const mbBase = grp.addPrimitive(matAsphaltBasalt, "amphitheater_basalt_plinths_and_chess_tables");

    // 4 Sculpted 3-Tier Semicircular/Curved Wooden Amphitheater Seating Forums along the Camellon!
    const ampForums = [
      [-48.0, 1],
      [-21.0, -1],
      [21.0, 1],
      [48.0, -1],
    ];
    for (const [fz, faceSign] of ampForums) {
      for (let tier = 0; tier < 3; tier++) {
        const rTier = 2.15 + tier * 0.68;
        const hTier = 0.42 + tier * 0.36;
        const arcSegs = 8;
        for (let s = 0; s < arcSegs; s++) {
          const a = -Math.PI * 0.42 + (Math.PI * 0.84 * (s + 0.5)) / arcSegs;
          const bx = Math.sin(a) * rTier * 0.92;
          const bz = fz + faceSign * Math.cos(a) * rTier;
          mbBase.addBox(bx, medY + (hTier - 0.06) * 0.5, bz, 0.72, hTier - 0.06, 0.62, cols.timberEarth, {
            yaw: a * faceSign,
            groundY: medY,
          });
          mbWood.addBox(bx, medY + hTier - 0.03, bz, 0.78, 0.06, 0.68, cols.marigoldGold, {
            yaw: a * faceSign,
            groundY: medY,
          });
        }
      }
      // Small circular basalt performance stage dais in front of each amphitheater
      mbBase.addCylinder(0, medY, fz - faceSign * 0.4, 1.55, 1.50, 0.14, 16, cols.darkIron, {
        groundY: medY,
      });
    }

    // 16 Linear Parota & Steel Promenade Reading / Chess Benches along the median walk
    for (const bz of [-60.0, -34.5, -14.5, 14.5, 34.5, 60.0]) {
      for (const sx of [-2.45, 2.45]) {
        mbBase.addBox(sx, medY + 0.22, bz, 0.56, 0.44, 2.20, cols.darkIron, { groundY: medY });
        mbWood.addBox(sx, medY + 0.47, bz, 0.62, 0.06, 2.30, cols.timberEarth, { groundY: medY });
        mbWood.addBox(sx + Math.sign(sx) * 0.26, medY + 0.74, bz, 0.06, 0.34, 2.25, cols.timberEarth, {
          groundY: medY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Amphitheater_Median_Benches", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Mural_Exhibition_Pavilion (Open-Air Street-Art Gallery Pavilion)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mural_Exhibition_Pavilion");
    const mbSteel = grp.addPrimitive(matDarkIron, "mural_pavilion_steel_portal_frames");
    const mbTrellis = grp.addPrimitive(matParotaTimber, "mural_pavilion_timber_shade_trellis");
    const mbMural = grp.addPrimitive(matMuralArt, "vibrant_tapatio_street_art_mural_panels");

    // Central Open-Air Modular Street-Art Gallery spanning Z in [-11.5, +11.5] (skipping Z = -2.2..+2.2 crosswalk!)
    for (const zSpanCenter of [-6.8, 6.8]) {
      // 4 Steel Portal Frames + Overhead Slatted Parota Shade Trellis (height = 4.15 m above median)
      for (let f = -1; f <= 1; f++) {
        const fz = zSpanCenter + f * 3.8;
        for (const sx of [-2.85, 2.85]) {
          mbSteel.addBox(sx, medY + 2.05, fz, 0.16, 4.10, 0.16, cols.darkIron, { groundY: medY });
        }
        mbSteel.addBox(0, medY + 4.08, fz, 5.95, 0.18, 0.16, cols.darkIron, { groundY: 4.0 });
      }
      for (let r = 0; r < 14; r++) {
        const rz = zSpanCenter - 4.2 + (8.4 * r) / 13;
        mbTrellis.addBox(0, medY + 4.24, rz, 6.2, 0.12, 0.08, cols.timberEarth, { groundY: 4.0 });
      }

      // 4 Freestanding Double-Sided Street-Art Mural Monolith Walls per wing (8 mural walls total!)
      for (const [mx, mz, myaw, seed] of [
        [-1.65, zSpanCenter - 1.9, 0.22, 11],
        [1.65, zSpanCenter - 1.9, -0.22, 22],
        [-1.65, zSpanCenter + 1.9, -0.22, 33],
        [1.65, zSpanCenter + 1.9, 0.22, 44],
      ]) {
        mbSteel.addBox(mx, medY + 1.55, mz, 2.45, 2.75, 0.16, cols.darkIron, {
          yaw: myaw,
          groundY: medY,
        });
        // Multi-layered 3D geometric Guadalajara mural composition (Zero-Blue!)
        const mCols = [cols.accentOrange, cols.marigoldGold, cols.jadeGreen, cols.roseStone, cols.jacaranda, cols.terracotta];
        const c = Math.cos(myaw);
        const s = Math.sin(myaw);
        for (const sideZ of [-0.10, 0.10]) {
          for (let tile = 0; tile < 6; tile++) {
            const lx = -0.82 + (tile % 3) * 0.82;
            const ly = 0.95 + Math.floor(tile / 3) * 1.12;
            const wx = mx + lx * c + sideZ * s;
            const wz = mz - lx * s + sideZ * c;
            mbMural.addBox(
              wx,
              medY + ly,
              wz,
              0.74,
              1.02,
              0.04,
              mCols[(tile + seed) % mCols.length],
              { yaw: myaw, groundY: medY }
            );
          }
          // Central raised golden agave-sun relief disk on each mural!
          mbMural.addCylinder(
            mx + sideZ * 1.3 * s,
            medY + 1.55,
            mz + sideZ * 1.3 * c,
            0.38,
            0.38,
            0.06,
            10,
            cols.marigoldGold,
            { groundY: medY + 1.0 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Mural_Exhibition_Pavilion", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Porfirian_Corner_Townhouses (12 Restored Porfirian Mansions on -X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Porfirian_Corner_Townhouses");
    const mbWall = grp.addPrimitive(matRoseCantera, "porfirian_rose_cantera_and_stucco_facades");
    const mbTrim = grp.addPrimitive(matParotaTimber, "porfirian_doors_cornices_and_mansards");
    const mbIron = grp.addPrimitive(matDarkIron, "porfirian_wrought_iron_balconies");
    const mbGlass = grp.addPrimitive(matWarmGlass, "porfirian_parlor_and_cafe_windows");

    const westFaceX = -11.2;
    const nWest = 12;
    const spanZ = 148.0 / nWest; // ~12.33 m per townhouse

    for (let i = 0; i < nWest; i++) {
      const cz = -74.0 + (i + 0.5) * spanZ;
      const isCorner = i === 0 || i === 5 || i === 6 || i === nWest - 1;
      const stories = isCorner || i % 2 === 1 ? 3 : 2;
      const hTown = stories === 3 ? 11.8 + (i % 2) * 0.45 : 8.9 + (i % 3) * 0.4;
      const wCol = i % 3 === 0 ? cols.roseStone : i % 3 === 1 ? cols.creamCantera : shadeColor(cols.roseStone, 0.90);

      // Townhouse body (X in [-16.95, -11.2])
      mbWall.addBox(-14.08, swY + hTown * 0.5, cz, 5.75, hTown, spanZ - 0.12, wCol, {
        groundY: swY,
        aoStrength: 0.34,
      });

      // Ground-floor Arched Porfirian Carriage Door & Book-Cafe Windows
      mbWall.addArch(westFaceX + 0.14, swY, cz, 2.8, 3.55, 0.28, 0.38, 10, cols.creamCantera, {
        yaw: Math.PI * 0.5,
        keystone: true,
        groundY: swY,
      });
      mbTrim.addBox(westFaceX + 0.05, swY + 1.75, cz, 0.12, 3.40, 2.15, cols.timberEarth, { groundY: swY });

      for (const wOff of [-spanZ * 0.30, spanZ * 0.30]) {
        mbWall.addBox(westFaceX + 0.08, swY + 2.05, cz + wOff, 0.16, 2.75, 1.85, cols.creamCantera, {
          groundY: swY,
        });
        mbGlass.addBox(westFaceX + 0.03, swY + 2.05, cz + wOff, 0.10, 2.45, 1.55, cols.warmGlass, {
          groundY: swY,
        });
      }

      // Upper-story Cantilevered Wrought-Iron Balconies & Porfirian Pediments
      for (let st = 1; st < stories; st++) {
        const fy = swY + 4.45 + (st - 1) * 3.55;
        for (const bOff of [-spanZ * 0.28, 0.0, spanZ * 0.28]) {
          if (bOff === 0.0 && !isCorner) continue;
          addBalconyWindow(mbWall, mbIron, mbGlass, westFaceX, fy, cz + bOff, 1.56, 2.35, 1, cols, st === 1);
        }
      }

      // Classical Roofline Cornice + Corner Octagonal Porfirian Mansard Turrets peaking at Y = 14.42 m!
      mbWall.addCorniceProfile(
        westFaceX + 0.05,
        swY + hTown - 0.38,
        cz,
        spanZ + 0.04,
        0.46,
        null,
        cols.creamCantera,
        { yaw: Math.PI * 0.5, height: 0.44, groundY: swY + hTown - 2.0 }
      );
      if (isCorner) {
        const turZ = cz + (i < 6 ? 1 : -1) * (spanZ * 0.24);
        mbWall.addCylinder(-12.7, swY + hTown, turZ, 1.85, 1.80, 1.15, 8, cols.creamCantera, {
          groundY: swY + hTown,
        });
        addSharedLatheY(
          mbIron,
          -12.7,
          swY + hTown + 1.15,
          turZ,
          [
            [1.96, 0.0],
            [1.62, 0.45],
            [0.85, 0.72],
            [0.0, 0.76],
          ],
          8,
          cols.darkIron,
          { groundY: swY + hTown + 1.0 }
        );
      } else {
        mbTrim.addPitchedTileRoof(
          -13.95,
          swY + hTown,
          cz,
          5.2,
          1.35,
          spanZ - 0.36,
          cols.terracotta,
          { overhang: 0.18, tilePitch: 1.05, maxCourses: 12, groundY: swY + hTown }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Porfirian_Corner_Townhouses", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: East_Design_Boutique_Row (12 Design Boutiques & Taprooms on +X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Design_Boutique_Row");
    const mbWall = grp.addPrimitive(matRoseCantera, "east_modern_boutique_concrete_and_brick");
    const mbWood = grp.addPrimitive(matParotaTimber, "east_boutique_brise_soleil_and_pergolas");
    const mbIron = grp.addPrimitive(matDarkIron, "east_boutique_steel_frames_and_terraces");
    const mbGlass = grp.addPrimitive(matWarmGlass, "east_boutique_showroom_glazing");
    const mbSign = grp.addPrimitive(matMuralArt, "boutique_colorful_blade_signs");

    const eastFaceX = 11.2;
    const nEast = 12;
    const spanZ = 148.0 / nEast;

    for (let b = 0; b < nEast; b++) {
      const cz = -74.0 + (b + 0.5) * spanZ;
      const floors = b % 3 === 0 ? 3 : 2;
      const hBldg = floors === 3 ? 11.6 + (b % 2) * 0.6 : 8.6 + (b % 3) * 0.45;
      const bodyCol = b % 3 === 0 ? cols.creamCantera : b % 3 === 1 ? cols.timberEarth : cols.roseStone;

      mbWall.addBox(14.08, swY + hBldg * 0.5, cz, 5.75, hBldg, spanZ - 0.14, bodyCol, {
        groundY: swY,
        aoStrength: 0.32,
      });

      mbIron.addBox(eastFaceX - 0.52, swY + 3.72, cz, 1.25, 0.18, spanZ - 0.24, cols.darkIron, {
        groundY: 3.5,
      });
      mbGlass.addBox(eastFaceX - 0.04, swY + 1.85, cz, 0.10, 3.55, spanZ * 0.80, cols.warmGlass, {
        groundY: swY,
      });
      for (let m = -2; m <= 2; m++) {
        mbIron.addBox(eastFaceX - 0.10, swY + 1.85, cz + m * (spanZ * 0.18), 0.10, 3.58, 0.08, cols.darkIron, {
          groundY: swY,
        });
      }
      mbSign.addBox(
        eastFaceX - 0.72,
        swY + 4.25,
        cz + spanZ * 0.34,
        0.85,
        0.52,
        0.08,
        b % 2 === 0 ? cols.accentOrange : cols.marigoldGold,
        { groundY: 4.0 }
      );

      for (let fl = 1; fl < floors; fl++) {
        const fy = swY + 4.05 + (fl - 1) * 3.55;
        mbWall.addBox(eastFaceX - 0.36, fy + 0.10, cz, 0.78, 0.15, spanZ * 0.86, cols.creamCantera, {
          groundY: fy,
        });
        mbWall.addBox(eastFaceX - 0.36, fy + 2.45, cz, 0.78, 0.15, spanZ * 0.86, cols.creamCantera, {
          groundY: fy,
        });
        mbGlass.addBox(eastFaceX - 0.04, fy + 1.28, cz, 0.10, 2.25, spanZ * 0.80, cols.warmGlass, {
          groundY: fy,
        });
        for (let f = -3; f <= 3; f++) {
          mbWood.addBox(eastFaceX - 0.42, fy + 1.28, cz + f * (spanZ * 0.12), 0.62, 2.22, 0.08, cols.marigoldGold, {
            yaw: 0.35,
            groundY: fy,
          });
        }
      }

      if (b % 2 === 0) {
        const ry = swY + hBldg;
        mbIron.addBox(eastFaceX + 0.12, ry + 0.52, cz, 0.06, 1.04, spanZ - 0.4, cols.darkIron, { groundY: ry });
        mbWood.addBox(12.8, ry + 2.35, cz, 2.8, 0.12, spanZ * 0.68, cols.timberEarth, { groundY: ry + 2.0 });
        for (const pzOff of [-spanZ * 0.28, spanZ * 0.28]) {
          mbIron.addBox(11.6, ry + 1.18, cz + pzOff, 0.10, 2.35, 0.10, cols.darkIron, { groundY: ry });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "East_Design_Boutique_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Jacaranda_Tree_Colonnade (30 Blooming Jacaranda & Ficus Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Jacaranda_Tree_Colonnade");
    const mbTrunk = grp.addPrimitive(matParotaTimber, "jacaranda_colonnade_trunks_and_branches");
    const mbBlossom = grp.addPrimitive(matJacarandaFoliage, "jacaranda_violet_and_jade_canopies");

    const medZs = [-66.0, -55.0, -40.0, -29.0, -15.0, 15.0, 29.0, 40.0, 55.0, 66.0];
    let jSeed = 2101;
    for (let i = 0; i < medZs.length; i++) {
      for (const sx of [-1, 1]) {
        addJacarandaTree(
          mbTrunk,
          mbBlossom,
          sx * 3.65,
          medY,
          medZs[i],
          10.8 + (i % 3) * 0.85,
          sx * 0.85,
          cols,
          jSeed++,
          bounds
        );
      }
    }

    // 10 Outer Sidewalk Jacarandas arching inward to interlock with the median canopy!
    for (const sx of [-1, 1]) {
      for (const sz of [-60.0, -32.0, -6.0, 32.0, 60.0]) {
        addJacarandaTree(
          mbTrunk,
          mbBlossom,
          sx * 10.15,
          swY,
          sz,
          10.4 + (Math.abs(Math.round(sz)) % 3) * 0.7,
          -sx * 1.15,
          cols,
          jSeed++,
          bounds
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Jacaranda_Tree_Colonnade", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: MiBici_Dock_Bay (2 Camellon Head Bike-Share Bays & 14 City Bikes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("MiBici_Dock_Bay");
    const mbFrame = grp.addPrimitive(matMuralArt, "mibici_orange_and_jade_city_bikes");
    const mbMetal = grp.addPrimitive(matRoseCantera, "mibici_dock_posts_and_handlebars");
    const mbDark = grp.addPrimitive(matDarkIron, "mibici_baseplates_tires_and_solar_masts");
    const mbGlow = grp.addPrimitive(matAmberGlow, "mibici_kiosk_touchscreens");

    // North & South Paseo Chapultepec MiBici Docking Bays at Z = -66.5 m and Z = +66.5 m!
    for (const bayZ of [-66.5, 66.5]) {
      mbDark.addBox(0, medY + 0.025, bayZ + 0.45, 7.6, 0.05, 1.65, cols.darkIron, { groundY: medY });

      // Solar Smart Kiosk Totem
      const kx = -3.45;
      mbFrame.addBox(kx, medY + 1.12, bayZ, 0.46, 2.20, 0.36, cols.jadeGreen, { groundY: medY });
      mbGlow.addBox(kx, medY + 1.35, bayZ + 0.19, 0.28, 0.36, 0.03, cols.amberGlow, {
        groundY: medY,
        aoStrength: 0.02,
      });
      mbDark.addCylinder(kx, medY + 2.20, bayZ, 0.045, 0.045, 0.90, 6, cols.darkIron, { groundY: medY + 2.0 });
      mbDark.addBox(kx, medY + 3.12, bayZ, 0.84, 0.06, 0.66, cols.timberEarth, { groundY: medY + 3.0 });

      // 8 Individual Docks & 7 Sculpted MiBici City Bicycles per bay (14 bikes total!)
      for (let d = 0; d < 8; d++) {
        const dx = -2.45 + d * 0.82;
        mbMetal.addBox(dx, medY + 0.40, bayZ, 0.16, 0.74, 0.18, cols.creamCantera, { groundY: medY });
        if (d !== 4) {
          addMiBiciBikeZ(mbFrame, mbMetal, mbDark, dx, medY + 0.05, bayZ, cols);
        }
      }
    }

    childNodes.push(scene.addNode({ name: "MiBici_Dock_Bay", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Median_Lamp_Posts (26 Promenade Lamps & Catenary String Garlands)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Median_Lamp_Posts");
    const mbPost = grp.addPrimitive(matDarkIron, "chapultepec_median_lamp_standards_and_cables");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_luminaires_and_festoon_garlands");

    const lampZs = [-69.0, -57.0, -45.0, -33.0, -21.0, -11.5, 11.5, 21.0, 33.0, 45.0, 57.0, 69.0];
    for (const tz of lampZs) {
      for (const sx of [-3.15, 3.15]) {
        mbPost.addCylinder(sx, medY, tz, 0.10, 0.07, 4.65, 8, cols.darkIron, { groundY: medY });
        mbPost.addBox(sx - Math.sign(sx) * 0.28, medY + 4.62, tz, 0.64, 0.08, 0.18, cols.darkIron, {
          groundY: 4.5,
        });
        mbGlow.addCylinder(sx - Math.sign(sx) * 0.48, medY + 4.44, tz, 0.14, 0.11, 0.18, 8, cols.amberGlow, {
          groundY: 4.5,
          aoStrength: 0.02,
        });
      }

      // Catenary Overhead Festival String-Light Garland spanning across the Camellon between lamp pairs!
      const festoonPts = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6;
        const fx = -3.15 + t * 6.30;
        const fy = medY + 4.50 - 0.34 * 4 * t * (1 - t);
        festoonPts.push([fx, fy, tz]);
        if (s > 0 && s < 6) {
          mbGlow.addSphere(fx, fy - 0.06, tz, 0.055, 0.065, 0.055, 4, 6, cols.amberGlow, {
            groundY: 4.0,
            aoStrength: 0.02,
          });
        }
      }
      mbPost.addTube(festoonPts, 0.014, 4, cols.darkIron, { groundY: 4.0 });
    }

    childNodes.push(scene.addNode({ name: "Median_Lamp_Posts", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "ChapuB3_Root",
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_C06.mjs",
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

buildC06();
