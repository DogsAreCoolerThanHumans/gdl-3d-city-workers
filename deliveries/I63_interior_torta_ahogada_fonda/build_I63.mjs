#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: I63 — Walkable Torta Ahogada Traditional Corner Fonda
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
const SHARD_ID = "I63";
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
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.2));
  const dir = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.95;
  return clamp(fade * dir * extra, 0.26, 1.06);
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
  const uvScale = opts.uvScale ?? 0.45;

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
  const aoStr = opts.aoStrength ?? 0.32;
  const uvScale = opts.uvScale ?? 0.45;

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

function buildTortaAhogadaFondaI63() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I63_Walkable_Torta_Ahogada_Corner_Fonda");

  // Warm Zero-Blue OLED PBR Material Library
  const matPastaTile = scene.addMaterial("Mosaico_Pasta_Hidraulico_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.56,
  });
  const matAdobeMasonry = scene.addMaterial("Muros_Ocre_Ladrillo_Cantera_Fonda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matClayWood = scene.addMaterial("Barro_Tonala_Madera_Parota_Birote", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matCopperStainless = scene.addMaterial("Cobre_Martillado_Acero_Herreria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.26,
  });
  const matStreetRoad = scene.addMaterial("Asfalto_Banqueta_SantaTere", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matWarmGlass = scene.addMaterial("Vitroleros_Cristal_Fonda", {
    baseColorFactor: [0.92, 0.84, 0.72, 0.58],
    metallicFactor: 0.16,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Lamparas_Barro_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Strict Zero-Blue Linear Palette — Traditional Guadalajara Torta Ahogada Corner Fonda
  const colAsphalt = hexToLinear("#2A2725");
  const colBanqueta = hexToLinear("#E6DAC7");
  const colCurb = hexToLinear("#F1E8DA");
  const colTrafficGold = hexToLinear("#F0A830");
  const colPastaIvory = hexToLinear("#F3E9D7");
  const colPastaOchre = hexToLinear("#DF9A44");
  const colPastaTerra = hexToLinear("#BD4E30");
  const colPastaJade = hexToLinear("#2D6A4F");
  const colOchreStucco = hexToLinear("#D8914E");
  const colCreamWall = hexToLinear("#F2E5D2");
  const colCanteraRosa = hexToLinear("#D8A383");
  const colBrickVault = hexToLinear("#A64A2E");
  const colSalsaRed = hexToLinear("#C9331C");
  const colBiroteGold = hexToLinear("#E59F32");
  const colParotaWood = hexToLinear("#683E24");
  const colPineTable = hexToLinear("#965D36");
  const colChalkBoard = hexToLinear("#242320");
  const colWroughtIron = hexToLinear("#2D2622");
  const colCopper = hexToLinear("#C8733B");
  const colBrass = hexToLinear("#CA9646");
  const colStainless = hexToLinear("#D7D0C7");
  const colGlassTint = hexToLinear("#635140");
  const colJamaicaRed = hexToLinear("#8F222A");
  const colHorchata = hexToLinear("#EFE6D5");
  const colTamarindo = hexToLinear("#8A4B22");
  const colWarmAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  const partNodeMap = new Map();

  // =========================================================================
  // 1. walkable_floor_slab — Y = 0.000m Corner Intersection Gutter + 0.160m Banqueta/Ramp
  //    + High-Detail 19m-Deep Guadalajara Hydraulic Pasta-Tile Dining Hall Floor!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbStreet = grp.addPrimitive(matStreetRoad, "corner_street_and_banqueta_016m");
    const mbPasta = grp.addPrimitive(matPastaTile, "hydraulic_pasta_tile_dining_floor");

    // Front (+Z) & Corner Side (+X) street asphalt aprons anchored at exact Y = 0.0000m!
    addHorizontalReliefGrid(mbStreet, -12.5, 13.5, 10.80, 13.40, 72, 10, (x, z, u, v) => ({
      y: (u === 0 || u === 1 || v === 0 || v === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.018,
      color: colAsphalt,
      ao: 1.0,
    }), { groundY: 0.0, aoStrength: 0.18 });

    addHorizontalReliefGrid(mbStreet, 10.80, 13.50, -12.5, 10.85, 10, 56, (x, z, u) => ({
      y: (u === 0 || u === 1) ? 0.0 : Math.sin(Math.PI * u) * 0.018,
      color: colAsphalt,
      ao: 1.0,
    }), { groundY: 0.0, aoStrength: 0.18 });

    // Rear/West 0.000m datum strips
    addHorizontalReliefGrid(mbStreet, -12.5, 10.85, -12.5, -11.15, 44, 4, (x, z, u, v) => ({
      y: (v === 0 || v === 1) ? 0.0 : 0.010,
      color: colAsphalt,
      ao: 0.96,
    }), { groundY: 0.0 });
    addHorizontalReliefGrid(mbStreet, -12.5, -8.65, -11.2, 10.85, 8, 40, (x, z, u) => ({
      y: (u === 0 || u === 1) ? 0.0 : 0.012,
      color: colAsphalt,
      ao: 0.96,
    }), { groundY: 0.0 });

    // Corner 0.160m Raised Concrete Banquetas wrapping +Z (Z in [8.0, 10.85]) and +X (X in [8.5, 10.85])
    // with Dual Corner ADA Wheelchair Curb-Cut Ramp at (+9.8, +10.0)!
    const evalCornerBanqueta = (x, z, curbDist) => {
      if (curbDist <= 0.0) return 0.0;
      let h = curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160;
      for (const [rx, rz] of [[9.75, 10.05], [-6.8, 10.25]]) {
        const d = Math.hypot((x - rx) * 0.85, (z - rz) * 0.85);
        if (d < 1.45) {
          h = Math.min(h, 0.160 * clamp((d - 0.32) / 1.13, 0.04, 1.0));
        }
      }
      const gx = Math.abs(((x % 1.10) + 1.10) % 1.10 - 0.55);
      const gz = Math.abs(((z % 1.10) + 1.10) % 1.10 - 0.55);
      if (h > 0.145 && (gx > 0.515 || gz > 0.515)) h -= 0.004;
      return h;
    };

    addHorizontalReliefGrid(mbStreet, -8.7, 10.85, 8.0, 10.85, 68, 12, (x, z) => {
      const cd = Math.min(10.85 - x, 10.85 - z, x - (-8.7));
      const y = evalCornerBanqueta(x, z, cd);
      return { y, color: cd < 0.22 ? colCurb : (Math.abs(x) < 1.8 ? colCanteraRosa : colBanqueta), ao: 1.0 };
    }, { groundY: 0.0 });

    addHorizontalReliefGrid(mbStreet, 8.5, 10.85, -11.2, 8.0, 10, 56, (x, z) => {
      const cd = Math.min(10.85 - x, z - (-11.2));
      const y = evalCornerBanqueta(x, z, cd);
      return { y, color: cd < 0.22 ? colCurb : colBanqueta, ao: 1.0 };
    }, { groundY: 0.0 });

    // Walkable 19.0m-Deep Interior Guadalajara Hydraulic Pasta-Tile Floor (X in [-8.5, +8.5], Z in [-11.0, +8.0], Y = 0.162m!)
    addHorizontalReliefGrid(mbPasta, -8.5, 8.5, -11.0, 8.0, 118, 132, (x, z) => {
      const tx = Math.abs(((x % 0.40) + 0.40) % 0.40 - 0.20);
      const tz = Math.abs(((z % 0.40) + 0.40) % 0.40 - 0.20);
      const grout = (tx > 0.182 || tz > 0.182) ? -0.0025 : 0.0;

      // Decorative pasta-tile carpet border & geometric diamond medallions!
      const inCarpet = Math.abs(x) < 6.4 && z > -7.8 && z < 6.6;
      const onBorder = inCarpet && (Math.abs(Math.abs(x) - 6.1) < 0.30 || Math.abs(z - 6.3) < 0.30 || Math.abs(z - (-7.5)) < 0.30);
      const ix = Math.floor((x + 20) / 0.40);
      const iz = Math.floor((z + 20) / 0.40);
      let col = ((ix + iz) & 1) === 0 ? colPastaIvory : colPastaOchre;
      if (onBorder) {
        col = ((ix + iz) & 1) === 0 ? colPastaJade : colPastaTerra;
      } else if (inCarpet) {
        const motif = ((ix % 4) === 0 && (iz % 4) === 0) || ((ix % 4) === 2 && (iz % 4) === 2);
        if (motif) col = colPastaTerra;
        else if (((ix + iz) % 4) === 0) col = colPastaJade;
      }
      return { y: 0.162 + grout, color: col, ao: 0.96 };
    }, { groundY: 0.16 });

    partNodeMap.set("walkable_floor_slab", scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Exact (localX: 0.0, localZ: +8.0, widthM: 2.8, heightM: 3.4, hollowDepthM: 6.0)
  //    Traditional Corner Fonda Archway + Overhead Rolled-Up Cortina Metalica Framing!
  //    100% OPEN X in [-1.85, +1.85], Y in [0.16, 3.82]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbCantera = grp.addPrimitive(matAdobeMasonry, "fonda_portal_cantera_piers");
    const mbRollGate = grp.addPrimitive(matCopperStainless, "fonda_rollup_gate_and_hinges");
    const mbWoodDoor = grp.addPrimitive(matClayWood, "fonda_open_colonial_doors");
    const mbDoorGlass = grp.addPrimitive(matWarmGlass, "fonda_door_panes");

    const ex = 0.0;
    const ez = 8.0;

    // Flush cantera & brass threshold plate at Y = 0.163m
    mbCantera.addBox(ex, 0.163, ez, 3.88, 0.008, 0.72, colCanteraRosa, { skipBottom: true, groundY: 0.16 });
    mbRollGate.addBox(ex, 0.168, ez + 0.20, 3.56, 0.006, 0.08, colBrass, { skipBottom: true, groundY: 0.16 });

    // Flanking Carved Cantera Rosa Piers at X = +-2.18m (leaves 3.72m clear width >> 2.80m!)
    for (const sx of [-1, 1]) {
      const px = sx * 2.18;
      mbCantera.addBox(px, 0.44, ez + 0.06, 0.64, 0.56, 0.76, colCanteraRosa, { groundY: 0.16 });
      mbCantera.addCylinder(px, 0.72, ez + 0.18, 0.22, 0.20, 3.05, 14, colCanteraRosa, {
        flutes: 12,
        rings: 3,
        groundY: 0.16,
      });
      mbCantera.addBox(px, 3.90, ez + 0.14, 0.68, 0.28, 0.80, colCanteraRosa, { groundY: 3.7 });

      // Vertical wrought-iron roll-up gate guide channels at X = +-1.90
      mbRollGate.addBox(sx * 1.90, 2.02, ez + 0.10, 0.09, 3.72, 0.12, colWroughtIron, { groundY: 0.16 });

      // Colonial Parota-Wood & Glass Saloon Doors swung 90 DEGREES OPEN INWARD at X = +-1.80 (Z = 7.88 -> 6.68)
      // Leaves 3.50m center walkway 100% open air!
      const dx = sx * 1.80;
      mbWoodDoor.addBox(dx, 0.92, ez - 0.60, 0.06, 1.48, 1.16, colParotaWood, { groundY: 0.16 });
      mbWoodDoor.addBox(dx, 3.36, ez - 0.60, 0.06, 0.28, 1.16, colParotaWood, { groundY: 3.2 });
      mbWoodDoor.addBox(dx, 2.44, ez - 0.06, 0.06, 1.56, 0.12, colParotaWood, { groundY: 1.6 });
      mbWoodDoor.addBox(dx, 2.44, ez - 1.14, 0.06, 1.56, 0.12, colParotaWood, { groundY: 1.6 });
      mbDoorGlass.addBox(dx, 2.44, ez - 0.60, 0.03, 1.52, 0.96, colGlassTint, { groundY: 1.6 });
      mbRollGate.addTube([[dx - sx * 0.05, 1.22, ez - 1.02], [dx - sx * 0.05, 1.78, ez - 1.02]], 0.016, 7, colBrass, {
        groundY: 1.1,
      });
    }

    // Overhead Rolled-Up Corrugated Steel Shutter Drum ("Cortina Metalica") strictly ABOVE Y = 3.88m (>> 3.40m!)
    mbRollGate.addTube([[-1.94, 4.10, ez + 0.14], [1.94, 4.10, ez + 0.14]], 0.20, 18, colWroughtIron, { groundY: 3.9 });
    mbRollGate.addBox(ex, 3.90, ez + 0.12, 3.86, 0.08, 0.16, colStainless, { groundY: 3.8 });
    // Hand-painted wrought-iron transom scroll arch above Y = 4.28m!
    mbCantera.addArch(ex, 4.28, ez + 0.06, 4.40, 1.05, 0.46, 0.34, 16, colCanteraRosa, {
      spandrel: true,
      keystone: true,
      groundY: 4.2,
    });

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. primary_structure — 2-Story Traditional Corner Casona Shell (Z = +8.0 & X = +8.5),
  //    Talavera Wainscot Walls, Catalan Brick Barrel-Vaulted Ceiling & Upper Balconies!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbWalls = grp.addPrimitive(matAdobeMasonry, "fonda_masonry_walls_and_upper_story");
    const mbVault = grp.addPrimitive(matClayWood, "catalan_brick_bovedas_and_vigas");
    const mbIron = grp.addPrimitive(matCopperStainless, "upper_balconies_and_window_grilles");

    // Helper for interior Talavera dado tile + warm ochre plaster masonry wall
    const makeInteriorWallEval = (baseCol) => (s, y) => {
      if (y < 1.38) {
        const tx = Math.abs(((s % 0.25) + 0.25) % 0.25 - 0.125);
        const ty = Math.abs(((y % 0.25) + 0.25) % 0.25 - 0.125);
        const grout = (tx > 0.11 || ty > 0.11) ? -0.004 : 0.015;
        const checker = ((Math.floor(s / 0.25) + Math.floor(y / 0.25)) & 1) === 0;
        const borderBand = y > 1.24;
        return {
          relief: grout,
          color: borderBand ? colPastaTerra : (checker ? colPastaIvory : colPastaOchre),
          ao: 0.96,
        };
      }
      // Exposed brick pilaster rhythm every 3.6m
      const pier = Math.abs(((s % 3.60) + 3.60) % 3.60 - 1.80) > 1.48;
      if (pier) {
        const brickJoint = Math.abs(((y % 0.14) + 0.14) % 0.14 - 0.07) > 0.055 ? -0.008 : 0.05;
        return { relief: brickJoint, color: colBrickVault, ao: 0.95 };
      }
      return { relief: 0.01, color: baseCol, ao: 0.94 };
    };

    // ----- A) +Z FRONT EXTERIOR & INTERIOR WALL AT Z = +8.00m (100% OPEN AT [-2.05, +2.05], Y < 4.25!) -----
    for (const [xA, xB] of [[-8.50, -2.08], [2.08, 8.50]]) {
      // Exterior street face (+Z = 8.02) with arched fonda window!
      addVerticalFacadeRelief(mbWalls, "+Z", 8.02, xA, xB, 0.16, 5.20, 26, 20, (x, y) => {
        const cxWin = (xA + xB) * 0.5;
        const dx = (x - cxWin) / 1.45;
        const archY = 2.85 + 0.55 * Math.sqrt(Math.max(0, 1.0 - dx * dx));
        const inWin = Math.abs(dx) < 1.0 && y > 1.15 && y < archY;
        if (inWin) {
          const bar = Math.abs(((x % 0.24) + 0.24) % 0.24 - 0.12) < 0.02 || Math.abs(y - 2.15) < 0.03;
          return {
            relief: bar ? -0.04 : -0.18,
            color: bar ? colWroughtIron : mixRgba(colGlassTint, colWarmAmber, 0.62),
            ao: 0.95,
          };
        }
        const plinth = y < 0.72;
        return { relief: plinth ? 0.06 : 0.02, color: plinth ? colCanteraRosa : colOchreStucco, ao: 0.98 };
      }, { groundY: 0.16 });

      // Interior dining face (-Z = 7.72)
      addVerticalFacadeRelief(mbWalls, "-Z", 7.72, xA, xB, 0.16, 4.85, 22, 16, makeInteriorWallEval(colCreamWall), {
        groundY: 0.16,
      });
    }

    // ----- B) +X CORNER SIDE STREET WALL (X = +8.50m) WITH OPEN TAKE-OUT SERVING WINDOW & ARCHES -----
    addVerticalFacadeRelief(mbWalls, "+X", 8.50, -11.0, 8.0, 0.16, 5.20, 68, 24, (z, y) => {
      const localZ = (((z + 11.0) % 4.75) / 4.75);
      const dx = (localZ - 0.5) / 0.28;
      const archY = 2.85 + 0.50 * Math.sqrt(Math.max(0, 1.0 - dx * dx));
      const inWin = Math.abs(dx) < 1.0 && y > 1.15 && y < archY;
      if (inWin) {
        const bar = Math.abs(((z % 0.24) + 0.24) % 0.24 - 0.12) < 0.02;
        return {
          relief: bar ? -0.04 : -0.18,
          color: bar ? colWroughtIron : mixRgba(colGlassTint, colWarmAmber, 0.62),
          ao: 0.95,
        };
      }
      return { relief: y < 0.72 ? 0.06 : 0.02, color: y < 0.72 ? colCanteraRosa : colOchreStucco, ao: 0.98 };
    }, { groundY: 0.16 });

    addVerticalFacadeRelief(mbWalls, "-X", 8.22, -11.0, 7.8, 0.16, 4.85, 64, 22, makeInteriorWallEval(colCreamWall), {
      groundY: 0.16,
    });

    // ----- C) WEST (-X = -8.50m) & REAR KITCHEN/DINING BACK WALL (-Z = -11.00m) -----
    addVerticalFacadeRelief(mbWalls, "+X", -8.22, -11.0, 7.8, 0.16, 4.85, 64, 22, makeInteriorWallEval(colCreamWall), {
      groundY: 0.16,
    });
    addVerticalFacadeRelief(mbWalls, "-X", -8.50, -11.0, 8.0, 0.16, 8.10, 56, 28, (z, y) => ({
      relief: (Math.abs(((y % 0.45) + 0.45) % 0.45 - 0.225) > 0.19) ? -0.015 : 0.02,
      color: y < 0.72 ? colCanteraRosa : colOchreStucco,
      ao: 0.96,
    }), { groundY: 0.16 });

    addVerticalFacadeRelief(mbWalls, "+Z", -10.72, -8.3, 8.3, 0.16, 4.85, 60, 22, makeInteriorWallEval(colCreamWall), {
      groundY: 0.16,
    });
    addVerticalFacadeRelief(mbWalls, "-Z", -11.00, -8.5, 8.5, 0.16, 8.10, 56, 28, (x, y) => ({
      relief: 0.02,
      color: y < 0.72 ? colCanteraRosa : colOchreStucco,
      ao: 0.96,
    }), { groundY: 0.16 });

    // ----- D) AUTHENTIC CATALAN BRICK BARREL-VAULTED CEILING ("BOVEDA CATALANA") & PAROTA VIGAS (Y = 4.85..5.28m) -----
    addHorizontalReliefGrid(mbVault, -8.3, 8.3, -10.8, 7.8, 72, 84, (x, z) => {
      // 5 Transverse brick barrel-vault bays arched along Z!
      const baySpan = 3.72;
      const localZ = (((z + 10.8) % baySpan) + baySpan) % baySpan;
      const archFrac = localZ / baySpan;
      const vaultRise = Math.sin(archFrac * Math.PI) * 0.42;
      const brickSeam = (Math.abs(((x % 0.28) + 0.28) % 0.28 - 0.14) > 0.12) || (Math.abs(((z % 0.14) + 0.14) % 0.14 - 0.07) > 0.058);
      return {
        y: 4.84 + vaultRise + (brickSeam ? 0.006 : 0.0),
        color: brickSeam ? colCreamWall : colBrickVault,
        ao: 0.86 + 0.14 * Math.sin(archFrac * Math.PI),
      };
    }, { flipDown: true, groundY: 4.6 });

    // Heavy Parota-Wood Ceiling Vigas between every Catalan vault bay (Y = 4.78m >> 3.40m portal!)
    for (let b = 0; b <= 5; b++) {
      const bz = -10.8 + b * 3.72;
      mbVault.addBox(0, 4.78, bz, 16.5, 0.22, 0.24, colParotaWood, { groundY: 4.6 });
    }

    // ----- E) UPPER SECOND-STORY CASONA FACADES (Y = 5.20..8.10m), JULIET BALCONIES & AZOTEA TINACO -----
    const makeUpperCasonaEval = (s, y) => {
      const bFrac = (((s % 3.40) + 3.40) % 3.40) / 3.40;
      const inDoor = bFrac > 0.26 && bFrac < 0.74 && y > 5.55 && y < 7.45;
      if (inDoor) {
        const mul = Math.abs(bFrac - 0.50) < 0.03 || Math.abs(y - 6.55) < 0.03;
        return { relief: mul ? -0.05 : -0.16, color: mul ? colParotaWood : mixRgba(colGlassTint, colWarmAmber, 0.45), ao: 0.95 };
      }
      return { relief: y > 7.75 ? 0.08 : 0.02, color: y > 7.75 ? colCanteraRosa : colOchreStucco, ao: 0.98 };
    };

    addVerticalFacadeRelief(mbWalls, "+Z", 8.02, -8.5, 8.5, 5.20, 8.10, 48, 14, makeUpperCasonaEval, { groundY: 5.0 });
    addVerticalFacadeRelief(mbWalls, "+X", 8.50, -11.0, 8.0, 5.20, 8.10, 52, 14, makeUpperCasonaEval, { groundY: 5.0 });
    mbWalls.addCorniceProfile(0.0, 7.82, -1.5, 17.0, 0.36, null, colCanteraRosa, {
      wrapRect: [17.0, 19.0],
      height: 0.36,
      groundY: 7.5,
    });

    // Waterproof terracotta azotea deck at Y = 8.10m + Parapets + Ribbed Rotoplas Tinaco
    addHorizontalReliefGrid(mbVault, -8.2, 8.2, -10.7, 7.7, 18, 20, (x, z, u, v) => ({
      y: 8.10 + 0.04 * (Math.abs(u - 0.5) + Math.abs(v - 0.5)),
      color: colPastaTerra,
      ao: 1.0,
    }), { groundY: 8.1 });
    mbWalls.addBox(0, 8.52, 7.86, 17.0, 0.84, 0.28, colOchreStucco, { groundY: 8.1 });
    mbWalls.addBox(8.36, 8.52, -1.5, 0.28, 0.84, 19.0, colOchreStucco, { groundY: 8.1 });

    mbIron.addLathe(-5.2, 8.55, -7.2, [
      [0.0, 0.0], [0.54, 0.0], [0.56, 0.20], [0.53, 0.28], [0.57, 0.46],
      [0.53, 0.54], [0.57, 0.76], [0.44, 1.02], [0.22, 1.12], [0.0, 1.16],
    ], 18, colWroughtIron, { groundY: 8.5 });

    // 6 Wrought-Iron Upper Juliet Balconies on +Z and +X
    for (const bx of [-5.1, 0.0, 5.1]) {
      mbWalls.addBox(bx, 5.42, 8.38, 2.15, 0.14, 0.72, colCanteraRosa, { groundY: 5.2 });
      mbIron.addTube([
        [bx - 1.02, 6.36, 8.05], [bx - 1.02, 6.36, 8.70], [bx + 1.02, 6.36, 8.70], [bx + 1.02, 6.36, 8.05],
      ], 0.024, 6, colWroughtIron, { groundY: 5.4 });
      for (let k = -4; k <= 4; k++) {
        mbIron.addCylinder(bx + k * 0.22, 5.48, 8.70, 0.013, 0.013, 0.88, 5, colWroughtIron, { groundY: 5.4 });
      }
    }
    for (const bz of [-6.5, -1.5, 3.5]) {
      mbWalls.addBox(8.86, 5.42, bz, 0.72, 0.14, 2.15, colCanteraRosa, { groundY: 5.2 });
      mbIron.addTube([
        [8.52, 6.36, bz - 1.02], [9.18, 6.36, bz - 1.02], [9.18, 6.36, bz + 1.02], [8.52, 6.36, bz + 1.02],
      ], 0.024, 6, colWroughtIron, { groundY: 5.4 });
      for (let k = -4; k <= 4; k++) {
        mbIron.addCylinder(9.18, 5.48, bz + k * 0.22, 0.013, 0.013, 0.88, 5, colWroughtIron, { groundY: 5.4 });
      }
    }

    partNodeMap.set("primary_structure", scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Scalloped Terracotta & Ochre Striped Corner Fonda Awning
  //    Wrapping +Z & +X Street Fronts + Interior Copper-and-Tile Kitchen Exhaust Hood!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbAwning = grp.addPrimitive(matClayWood, "scalloped_striped_fonda_awning");
    const mbHood = grp.addPrimitive(matCopperStainless, "awning_spears_and_copper_kitchen_hood");

    // Front (+Z) Striped Scalloped Awning flanking & crowning the corner facade (Y = 4.48 -> 3.92m, Z = 8.04 -> 10.15m)
    const nFrontStripes = 34;
    for (let i = 0; i < nFrontStripes; i++) {
      const xa = -8.4 + (16.9 * i) / nFrontStripes;
      const xb = -8.4 + (16.9 * (i + 1)) / nFrontStripes;
      // Raise center section slightly over entrance_main (X in [-2.2, 2.2]) for grand clear sightline!
      const lift = Math.abs((xa + xb) * 0.5) < 2.3 ? 0.36 : 0.0;
      const cStripe = i % 2 === 0 ? colPastaTerra : colCreamWall;
      mbAwning.addFlatQuad(
        [xa, 4.48 + lift, 8.05],
        [xb, 4.48 + lift, 8.05],
        [xb, 3.94 + lift, 10.12],
        [xa, 3.94 + lift, 10.12],
        cStripe,
        { groundY: 3.8 }
      );
      mbAwning.addFlatQuad(
        [xa, 3.92 + lift, 10.12],
        [xb, 3.92 + lift, 10.12],
        [xb, 4.46 + lift, 8.05],
        [xa, 4.46 + lift, 8.05],
        shadeColor(cStripe, 0.85),
        { groundY: 3.8 }
      );
      mbAwning.addBox((xa + xb) * 0.5, 3.84 + lift, 10.12, (xb - xa) * 0.92, 0.18, 0.03, cStripe, { groundY: 3.7 });
    }

    // Side (+X) Corner Wrap-Around Striped Scalloped Awning (Z in [-10.5, +8.0], X = 8.52 -> 10.35m)
    const nSideStripes = 36;
    for (let i = 0; i < nSideStripes; i++) {
      const za = -10.5 + (18.5 * i) / nSideStripes;
      const zb = -10.5 + (18.5 * (i + 1)) / nSideStripes;
      const cStripe = i % 2 === 0 ? colPastaTerra : colCreamWall;
      mbAwning.addFlatQuad(
        [8.52, 4.48, zb],
        [8.52, 4.48, za],
        [10.35, 3.94, za],
        [10.35, 3.94, zb],
        cStripe,
        { groundY: 3.8 }
      );
      mbAwning.addFlatQuad(
        [10.35, 3.92, za],
        [10.35, 3.92, zb],
        [8.52, 4.46, zb],
        [8.52, 4.46, za],
        shadeColor(cStripe, 0.85),
        { groundY: 3.8 }
      );
      mbAwning.addBox(10.35, 3.84, (za + zb) * 0.5, 0.03, 0.18, (zb - za) * 0.92, cStripe, { groundY: 3.7 });
    }

    // Wrought-iron spear support struts along +Z & +X awnings
    for (const sx of [-7.8, -4.8, -2.35, 2.35, 4.8, 7.8]) {
      const lift = Math.abs(sx) < 2.4 ? 0.36 : 0.0;
      mbHood.addTube([[sx, 3.45 + lift, 8.06], [sx, 3.92 + lift, 10.05]], 0.022, 6, colWroughtIron, { groundY: 3.4 });
    }
    for (const sz of [-9.5, -5.5, -1.5, 2.5, 6.5]) {
      mbHood.addTube([[8.54, 3.45, sz], [10.28, 3.92, sz]], 0.022, 6, colWroughtIron, { groundY: 3.4 });
    }

    // Interior Hammered-Copper & Tile Carnitas Kitchen Exhaust Hood Canopy (X = -5.8, Z in [-8.6, +1.6], Y = 2.45..4.80m)
    mbHood.addFlatQuad([-6.9, 2.45, 1.6], [-4.5, 2.45, 1.6], [-4.9, 3.35, 1.4], [-6.7, 3.35, 1.4], colCopper, { groundY: 2.4 });
    mbHood.addFlatQuad([-4.5, 2.45, 1.6], [-4.5, 2.45, -8.6], [-4.9, 3.35, -8.4], [-4.9, 3.35, 1.4], colCopper, { groundY: 2.4 });
    mbHood.addFlatQuad([-4.5, 2.45, -8.6], [-6.9, 2.45, -8.6], [-6.7, 3.35, -8.4], [-4.9, 3.35, -8.4], colCopper, { groundY: 2.4 });
    mbHood.addBox(-5.8, 4.10, -3.5, 1.25, 1.55, 8.6, colStainless, { groundY: 3.3 });

    partNodeMap.set("architectural_canopy", scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Tiled Salsa & Carnitas Bar, Hammered Copper Cazos,
  //    Clay Salsa Cazuelas, Birote Baskets, Vitroleros, Counter Stools, 10 Dining Tables,
  //    36 Colonial Wooden Chairs & Chalk Menu Boards! (Center [-1.8..+1.8] aisle 100% OPEN!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbTileBar = grp.addPrimitive(matPastaTile, "talavera_salsa_bar_and_counters");
    const mbCopper = grp.addPrimitive(matCopperStainless, "copper_cazos_stainless_stools");
    const mbWoodClay = grp.addPrimitive(matClayWood, "dining_tables_chairs_cazuelas_birotes");
    const mbVitroleros = grp.addPrimitive(matWarmGlass, "aguas_frescas_vitroleros_sneeze_guard");

    // ----- A) WEST CARNITAS & TORTA AHOGADA SALSA BAR (X = -5.6, Z in [-8.6, +1.8]) -----
    mbTileBar.addBox(-5.55, 0.64, -3.4, 1.65, 0.96, 10.4, colPastaOchre, { groundY: 0.16 });
    mbCopper.addBox(-5.55, 1.15, -3.4, 1.82, 0.06, 10.56, colStainless, { groundY: 1.1 });
    mbVitroleros.addBox(-4.68, 1.48, -1.8, 0.04, 0.62, 6.8, colGlassTint, { groundY: 1.2 });

    // 3 Iconic Hammered Copper Carnitas Cauldrons ("Cazos de Cobre de Santa Clara")!
    for (const czCazo of [-6.8, -4.8, -2.8]) {
      mbCopper.addLathe(-5.55, 1.18, czCazo, [
        [0.34, 0.00], [0.46, 0.14], [0.54, 0.36], [0.58, 0.42], [0.50, 0.42], [0.46, 0.18], [0.0, 0.18],
      ], 20, colCopper, { groundY: 1.18 });
      // Twin copper loop handles + mounds of golden braised carnitas inside!
      for (const hSide of [-1, 1]) {
        mbCopper.addTube([
          [-5.55, 1.48, czCazo + hSide * 0.54],
          [-5.55, 1.56, czCazo + hSide * 0.66],
          [-5.55, 1.38, czCazo + hSide * 0.52],
        ], 0.018, 6, colBrass, { groundY: 1.3 });
      }
      mbWoodClay.addSphere(-5.55, 1.38, czCazo, 0.38, 0.12, 0.38, 7, 12, colBiroteGold, { groundY: 1.2 });
    }

    // 4 Tlaquepaque Earthenware Clay Salsa Cazuelas (Tomato Sauce & Fiery Chile de Arbol!) + Birote Baskets!
    for (let c = 0; c < 4; c++) {
      const czSalsa = -1.1 + c * 0.72;
      mbWoodClay.addLathe(-5.35, 1.18, czSalsa, [
        [0.18, 0.0], [0.27, 0.10], [0.29, 0.22], [0.25, 0.22], [0.24, 0.16], [0.0, 0.16],
      ], 16, colBrickVault, { groundY: 1.18 });
      // Simmering red salsa surface + wooden ladle handle!
      mbWoodClay.addCylinder(-5.35, 1.33, czSalsa, 0.23, 0.23, 0.02, 14, c % 2 === 0 ? colSalsaRed : colOrange, {
        groundY: 1.3,
      });
      mbWoodClay.addTube([[-5.35, 1.34, czSalsa], [-5.12, 1.54, czSalsa + 0.12]], 0.012, 5, colPineTable, {
        groundY: 1.3,
      });
    }

    // 2 Woven Baskets piled high with Crusty Golden Guadalajara Birotes Salados (Z = +1.3 & -8.0)!
    for (const bzBasket of [1.35, -8.05]) {
      mbWoodClay.addLathe(-5.50, 1.18, bzBasket, [
        [0.26, 0.0], [0.36, 0.18], [0.38, 0.22], [0.34, 0.22], [0.30, 0.08], [0.0, 0.08],
      ], 14, colOchreStucco, { groundY: 1.18 });
      for (let b = 0; b < 6; b++) {
        const ang = (b % 3) * 0.5 - 0.5;
        mbWoodClay.addSphere(
          -5.50 + ((b % 2) - 0.5) * 0.18,
          1.34 + Math.floor(b / 2) * 0.07,
          bzBasket + ((b % 3) - 1) * 0.11,
          0.08,
          0.06,
          0.22,
          6,
          10,
          colBiroteGold,
          { groundY: 1.2 }
        );
        void ang;
      }
    }

    // 8 Classic Tiled/Chrome Counter Stools anchored along the Salsa & Carnitas Bar (X = -3.85, Z = -7.8..+1.3)
    for (let s = 0; s < 8; s++) {
      const sz = -7.6 + s * 1.26;
      const sx = -3.85;
      mbWoodClay.addCylinder(sx, 0.78, sz, 0.19, 0.19, 0.08, 16, s % 2 === 0 ? colPastaTerra : colPastaOchre, {
        groundY: 0.16,
      });
      mbCopper.addRing(sx, 0.36, sz, 0.14, 0.165, 0.025, 14, colStainless, { groundY: 0.16 });
      for (let l = 0; l < 4; l++) {
        const a = (TAU * l) / 4 + Math.PI / 4;
        mbCopper.addTube([
          [sx + 0.18 * Math.cos(a), 0.16, sz + 0.18 * Math.sin(a)],
          [sx + 0.13 * Math.cos(a), 0.78, sz + 0.13 * Math.sin(a)],
        ], 0.015, 6, colStainless, { groundY: 0.16 });
      }
    }

    // ----- B) REAR AGUAS FRESCAS & CASHIER COUNTER (Z = -9.4, X in [-2.2, +6.8]) + 3 GLASS VITROLEROS! -----
    mbTileBar.addBox(2.3, 0.64, -9.4, 8.6, 0.96, 1.35, colPastaJade, { groundY: 0.16 });
    mbWoodClay.addBox(2.3, 1.15, -9.4, 8.8, 0.06, 1.48, colParotaWood, { groundY: 1.1 });

    const vitroleroFlavors = [
      [-0.4, colHorchata],
      [0.6, colJamaicaRed],
      [1.6, colTamarindo],
    ];
    for (const [vx, fCol] of vitroleroFlavors) {
      // Barrel-shaped glass Agua Fresca Vitrolero jar + liquid core + lid!
      mbVitroleros.addLathe(vx, 1.18, -9.2, [
        [0.16, 0.0], [0.24, 0.14], [0.25, 0.34], [0.18, 0.48], [0.20, 0.54],
      ], 16, colGlassTint, { groundY: 1.18 });
      mbWoodClay.addCylinder(vx, 1.20, -9.2, 0.21, 0.21, 0.34, 14, fCol, { groundY: 1.18 });
      mbWoodClay.addCylinder(vx, 1.72, -9.2, 0.21, 0.16, 0.05, 14, colPastaTerra, { groundY: 1.7 });
    }

    // Framed Chalk Menu Boards mounted on West (-8.16) & Rear (-10.66) Walls!
    for (const [mx, my, mz, mw, mh, rotY] of [
      [-8.16, 2.85, -3.5, 4.8, 1.15, Math.PI * 0.5],
      [2.40, 2.75, -10.66, 5.4, 1.20, 0.0],
    ]) {
      mbWoodClay.addBox(mx, my, mz, mw + 0.18, mh + 0.18, 0.06, colParotaWood, { yaw: rotY, groundY: 2.0 });
      mbWoodClay.addBox(mx + (rotY ? 0.02 : 0), my, mz + (rotY ? 0 : 0.02), mw, mh, 0.05, colChalkBoard, {
        yaw: rotY,
        groundY: 2.0,
      });
    }

    // ----- C) 10 TRADITIONAL PAROTA-WOOD FONDA DINING TABLES & 38 SPINDLE-BACK CHAIRS -----
    // Arranged cleanly in East Dining Zone (X = +3.4 & +6.4, Z = -6.2, -2.6, +1.0, +4.6)
    // plus West Front Corner Window Zone (X = -5.6, Z = +4.4 & +6.2) -> Center [-1.9..+1.9] walkway 100% OPEN!
    const tableCoords = [
      [3.4, 4.6], [6.4, 4.6],
      [3.4, 1.0], [6.4, 1.0],
      [3.4, -2.6], [6.4, -2.6],
      [3.4, -6.2], [6.4, -6.2],
      [-5.6, 4.2], [-5.6, 6.2],
    ];

    for (let t = 0; t < tableCoords.length; t++) {
      const [tx, tz] = tableCoords[t];
      // Wooden tabletop with pasta-tile trivet center + 4 turned legs
      mbWoodClay.addBox(tx, 0.90, tz, 1.18, 0.055, 1.18, colPineTable, { groundY: 0.16 });
      mbTileBar.addBox(tx, 0.932, tz, 0.44, 0.01, 0.44, t % 2 === 0 ? colPastaTerra : colPastaJade, {
        skipBottom: true,
        groundY: 0.9,
      });
      for (const lx of [-0.48, 0.48]) {
        for (const lz of [-0.48, 0.48]) {
          mbWoodClay.addCylinder(tx + lx, 0.16, tz + lz, 0.032, 0.042, 0.72, 8, colParotaWood, { groundY: 0.16 });
        }
      }
      // Plated Torta Ahogada in Clay Plato Hondo + Lime/Salsa Bowls on Every Table!
      mbWoodClay.addLathe(tx - 0.24, 0.93, tz, [[0.14, 0.0], [0.18, 0.05], [0.15, 0.05], [0.0, 0.02]], 10, colBrickVault, {
        groundY: 0.9,
      });
      mbWoodClay.addSphere(tx - 0.24, 0.98, tz, 0.11, 0.05, 0.07, 6, 8, colBiroteGold, { groundY: 0.9 });
      mbWoodClay.addCylinder(tx + 0.22, 0.93, tz + 0.18, 0.07, 0.09, 0.06, 10, colSalsaRed, { groundY: 0.9 });

      // 4 Traditional Tapatio Wooden Dining Chairs around each table
      const chairOffsets = [
        [0, -0.74, 0],
        [0, 0.74, Math.PI],
        [-0.74, 0, Math.PI * 0.5],
        [0.74, 0, -Math.PI * 0.5],
      ];
      for (const [ox, oz, cyaw] of chairOffsets) {
        const cx = tx + ox;
        const cz = tz + oz;
        const c = Math.cos(cyaw);
        const s = Math.sin(cyaw);
        mbWoodClay.addBox(cx, 0.60, cz, 0.44, 0.04, 0.44, colOchreStucco, { yaw: cyaw, groundY: 0.16 });
        for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
          const wx = cx + lx * c + lz * s;
          const wz = cz - lx * s + lz * c;
          const legH = lz < 0 ? 0.90 : 0.44;
          mbWoodClay.addCylinder(wx, 0.16, wz, 0.020, 0.022, legH, 6, colParotaWood, { groundY: 0.16 });
        }
        // Horizontal carved backrest slats
        for (const by of [0.84, 1.00]) {
          const bx = cx + 0 * c + (-0.18) * s;
          const bz = cz - 0 * s + (-0.18) * c;
          mbWoodClay.addBox(bx, by, bz, 0.40, 0.065, 0.028, colParotaWood, { yaw: cyaw, groundY: 0.6 });
        }
      }
    }

    partNodeMap.set("interior_furniture_or_facade", scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — 12 Hanging Tonala Clay & Warm-Amber Globe Pendant Lamps
  //    (Y >= 3.65m), Exterior Awning Festoon Lights, Backlit Menu Header & Tactile Domes!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbGlow = grp.addPrimitive(matWarmOled, "tonala_pendant_globes_and_festoons");
    const mbClayShade = grp.addPrimitive(matClayWood, "tonala_burnished_clay_lamp_shades");
    const mbIronCord = grp.addPrimitive(matCopperStainless, "pendant_chains_and_street_sconces");

    // 12 Hanging Perforated Tonala Clay Bell Pendant Lamps across the Catalan Vaulted Dining Room
    // Suspended at Y = 3.72m (>> 3.40m portal clear height!)
    for (const px of [-5.2, 0.0, 4.9]) {
      for (const pz of [-8.0, -4.2, -0.4, 3.8]) {
        mbIronCord.addCylinder(px, 3.92, pz, 0.015, 0.015, 1.05, 6, colWroughtIron, { groundY: 3.9 });
        mbClayShade.addLathe(px, 3.72, pz, [
          [0.32, 0.00], [0.28, 0.12], [0.16, 0.24], [0.05, 0.28],
        ], 16, colPastaTerra, { groundY: 3.7 });
        mbGlow.addSphere(px, 3.70, pz, 0.14, 0.12, 0.14, 8, 12, colWarmAmber, { aoStrength: 0.02, groundY: 3.6 });
      }
    }

    // Warm Incandescent Festoon String Bulbs along +Z & +X Corner Fonda Awnings
    for (let i = 0; i < 11; i++) {
      const fx = -7.5 + i * 1.50;
      const lift = Math.abs(fx) < 2.3 ? 0.36 : 0.0;
      mbGlow.addSphere(fx, 3.86 + lift, 9.85, 0.052, 0.068, 0.052, 7, 10, colWarmAmber, { aoStrength: 0.03 });
    }
    for (let i = 0; i < 11; i++) {
      const fz = -9.5 + i * 1.70;
      mbGlow.addSphere(10.08, 3.86, fz, 0.052, 0.068, 0.052, 7, 10, colWarmAmber, { aoStrength: 0.03 });
    }

    // Warm Backlit Header Strip under the Copper Carnitas Hood + Neon-Amber "TORTAS AHOGADAS" Corner Sign!
    mbGlow.addBox(-4.62, 2.46, -3.5, 0.06, 0.06, 9.8, colWarmAmber, { aoStrength: 0.02, groundY: 2.4 });
    mbIronCord.addBox(0.0, 4.96, 8.28, 4.40, 0.46, 0.14, colWroughtIron, { groundY: 4.8 });
    mbGlow.addBox(0.0, 4.96, 8.36, 4.16, 0.32, 0.04, colOrange, { aoStrength: 0.02, groundY: 4.8 });

    // Corner ADA Ramp 3D Yellow Tactile Domes & Fluted Corner Bollards
    for (const [rx, rz] of [[9.85, 10.35], [-6.8, 10.48]]) {
      mbGlow.addBox(rx, 0.055, rz, 1.08, 0.020, 0.52, colTrafficGold, { skipBottom: true, aoStrength: 0.05 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbGlow.addCylinder(rx + dx * 0.13, 0.065, rz + dz * 0.14, 0.025, 0.016, 0.014, 6, colWarmAmber, {
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    }
    for (const [bx, bz] of [[8.8, 10.3], [10.3, 8.8], [-3.2, 10.3], [3.2, 10.3]]) {
      mbIronCord.addCylinder(bx, 0.16, bz, 0.09, 0.08, 0.82, 12, colWroughtIron, { flutes: 6, groundY: 0.16 });
      mbGlow.addRing(bx, 0.78, bz, 0.076, 0.090, 0.055, 10, colWarmAmber, { aoStrength: 0.03 });
    }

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

buildTortaAhogadaFondaI63();
